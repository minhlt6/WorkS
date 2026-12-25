import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  CertificateOcrFieldsDto,
  CertificateOcrResultDto,
} from '@crewlink/shared-types';

export const CERTIFICATE_OCR_PROVIDER = Symbol('CERTIFICATE_OCR_PROVIDER');

export interface ICertificateOcrProvider {
  extractCertificate(params: {
    certId: string;
    certTypeCode: string;
    privateFileKey: string | null;
  }): Promise<CertificateOcrResultDto>;
}

const OCR_TIMEOUT_MS = 8000;

function readNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeDateField(value: unknown): string | null {
  const str = readNonEmptyString(value);
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const isoSlice = str.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoSlice)) return isoSlice;
  return str;
}

function extractFieldsFromPayload(payload: Record<string, unknown>): CertificateOcrFieldsDto | null {
  const nested =
    payload.extractedFields && typeof payload.extractedFields === 'object' && !Array.isArray(payload.extractedFields)
      ? (payload.extractedFields as Record<string, unknown>)
      : payload.fields && typeof payload.fields === 'object' && !Array.isArray(payload.fields)
        ? (payload.fields as Record<string, unknown>)
        : payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
          ? (payload.data as Record<string, unknown>)
          : payload;

  const certTypeCode = readNonEmptyString(nested.certTypeCode ?? payload.certTypeCode);
  const certNumber = readNonEmptyString(nested.certNumber ?? payload.certNumber);
  const issuingAuthority = readNonEmptyString(nested.issuingAuthority ?? payload.issuingAuthority);
  const issueDate = normalizeDateField(nested.issueDate ?? payload.issueDate);
  const expiryDate = normalizeDateField(nested.expiryDate ?? payload.expiryDate);

  const hasAnyExtractedField = Boolean(
    certTypeCode || certNumber || issuingAuthority || issueDate || expiryDate,
  );

  if (!hasAnyExtractedField) {
    return null;
  }

  return {
    certTypeCode,
    certNumber,
    issuingAuthority,
    issueDate,
    expiryDate,
  };
}

@Injectable()
export class ConfigurableHttpCertificateOcrProvider implements ICertificateOcrProvider {
  constructor(@Optional() private readonly config?: ConfigService) {}

  async extractCertificate(params: {
    certId: string;
    certTypeCode: string;
    privateFileKey: string | null;
  }): Promise<CertificateOcrResultDto> {
    const checkedAt = new Date().toISOString();
    const fileKey = params.privateFileKey?.trim() ?? '';

    if (!fileKey) {
      return {
        status: 'NO_FILE_ATTACHED',
        provider: null,
        confidence: null,
        extractedFields: null,
        messageVi: 'Chứng chỉ chưa đính kèm tệp scan gốc để chạy OCR.',
        checkedAt,
      };
    }

    const ocrProvider = this.getEnv('OCR_PROVIDER');
    const ocrApiUrl = this.getEnv('OCR_API_URL');
    const ocrApiKey = this.getEnv('OCR_API_KEY');

    if (
      !ocrProvider ||
      ocrProvider.toLowerCase() === 'manual' ||
      !ocrApiUrl ||
      !ocrApiKey
    ) {
      return {
        status: 'NOT_CONFIGURED',
        provider: null,
        confidence: null,
        extractedFields: null,
        messageVi:
          'Chưa cấu hình dịch vụ OCR tự động — vui lòng kiểm tra và đối chiếu bản scan thủ công.',
        checkedAt,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), OCR_TIMEOUT_MS);

    try {
      const res = await fetch(ocrApiUrl, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ocrApiKey}`,
        },
        body: JSON.stringify({
          provider: ocrProvider,
          certId: params.certId,
          fileKey,
          certTypeCode: params.certTypeCode,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody =
          typeof res.text === 'function' ? await res.text().catch(() => '') : '';
        return {
          status: 'FAILED',
          provider: ocrProvider,
          confidence: null,
          extractedFields: null,
          messageVi: 'Không thể trích xuất OCR từ dịch vụ bên ngoài — vui lòng duyệt thủ công.',
          errorMessage: `HTTP ${res.status}${errBody ? `: ${errBody.slice(0, 200)}` : ''}`,
          checkedAt,
        };
      }

      let json: Record<string, unknown> | null = null;
      if (typeof res.text === 'function') {
        const rawText = await res.text().catch(() => '');
        if (rawText) {
          try {
            const parsed: unknown = JSON.parse(rawText);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              json = parsed as Record<string, unknown>;
            }
          } catch {
            json = null;
          }
        } else if (typeof (res as Response).json === 'function') {
          const parsed: unknown = await (res as Response).json().catch(() => null);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            json = parsed as Record<string, unknown>;
          }
        }
      } else if (typeof (res as Response).json === 'function') {
        const parsed: unknown = await (res as Response).json().catch(() => null);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          json = parsed as Record<string, unknown>;
        }
      }

      if (!json) {
        return {
          status: 'FAILED',
          provider: ocrProvider,
          confidence: null,
          extractedFields: null,
          messageVi: 'Không thể trích xuất OCR từ dịch vụ bên ngoài — vui lòng duyệt thủ công.',
          errorMessage: 'Phản hồi OCR không phải định dạng JSON hợp lệ.',
          checkedAt,
        };
      }

      const extractedFields = extractFieldsFromPayload(json);
      if (!extractedFields) {
        return {
          status: 'FAILED',
          provider: ocrProvider,
          confidence: null,
          extractedFields: null,
          messageVi: 'Không thể trích xuất OCR từ dịch vụ bên ngoài — vui lòng duyệt thủ công.',
          errorMessage: 'Phản hồi OCR không chứa các trường thông tin chứng chỉ hợp lệ.',
          checkedAt,
        };
      }

      const confidence =
        typeof json.confidence === 'number' && Number.isFinite(json.confidence)
          ? Math.max(0, Math.min(1, json.confidence))
          : null;

      return {
        status: 'EXTRACTED',
        provider: ocrProvider,
        confidence,
        extractedFields,
        messageVi:
          'Đã trích xuất thông tin chứng chỉ từ dịch vụ OCR — vui lòng đối chiếu với bản scan trước khi xác thực.',
        errorMessage: null,
        checkedAt,
      };
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.name === 'AbortError'
            ? 'Yêu cầu OCR quá thời gian chờ (timeout 8s).'
            : err.message
          : String(err);
      return {
        status: 'FAILED',
        provider: ocrProvider,
        confidence: null,
        extractedFields: null,
        messageVi: 'Không thể trích xuất OCR từ dịch vụ bên ngoài — vui lòng duyệt thủ công.',
        errorMessage,
        checkedAt,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  private getEnv(key: string): string | undefined {
    const val = this.config?.get<string>(key) ?? process.env[key];
    return typeof val === 'string' && val.trim() !== '' ? val.trim() : undefined;
  }
}
