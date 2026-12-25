import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type {
  DocumentAccessGrantDto,
  DocumentAuditLogDto,
  ExtractCvDocumentInput,
  ExtractCvDocumentResponseDto,
  SeafarerCertificateDto,
  SeaServiceLogDto,
  SeaServiceLogInput,
  SyncConflictItemDto,
  UpsertCertificateInput,
  VaultSyncBatchInput,
  VaultSyncResponseDto,
} from '@crewlink/shared-types';
import { and, desc, eq, inArray } from 'drizzle-orm';
import * as mammoth from 'mammoth';
import pdfParseImport from 'pdf-parse';
import { threeWayMergeRecord } from '../common/utils/three-way-merge';
import { DRIZZLE_DB, DrizzleDatabase } from '../database/database.module';
import {
  applications,
  companies,
  documentAccessGrants,
  documentAuditLogs,
  jobPosts,
  seaServiceLogs,
  seafarerCertificates,
  seafarerProfiles,
  seafarerSavedJobs,
  seafarerTalents,
  users,
} from '../database/schema';
import { CacheService } from '../infra/cache.service';
import { StorageService } from '../storage/storage.service';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_YYYY_MM_DD_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_CV_EXTRACT_BYTES = 10 * 1024 * 1024;
const MAX_CV_EXTRACTED_CHARS = 20_000;

const CERT_MERGE_FIELDS = [
  'certTypeCode',
  'certNumber',
  'issuingAuthority',
  'issueDate',
  'expiryDate',
  'privateFileKey',
] as const;

const SEA_MERGE_FIELDS = [
  'vesselName',
  'vesselTypeCode',
  'imoOrVrNumber',
  'flagState',
  'dwt',
  'grt',
  'engineKw',
  'mainEngineMake',
  'rankCode',
  'companyName',
  'signOnDate',
  'signOffDate',
  'monthsServed',
] as const;

function normalizeCertBaseSnapshot(
  raw?: Record<string, unknown> | null,
): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const out: Record<string, unknown> = {};
  if ('certTypeCode' in raw) {
    out.certTypeCode = typeof raw.certTypeCode === 'string' ? raw.certTypeCode.trim() : raw.certTypeCode;
  }
  if ('certNumber' in raw) {
    out.certNumber = typeof raw.certNumber === 'string' ? raw.certNumber.trim() : raw.certNumber;
  }
  if ('issuingAuthority' in raw) {
    out.issuingAuthority =
      typeof raw.issuingAuthority === 'string'
        ? raw.issuingAuthority.trim() || null
        : (raw.issuingAuthority ?? null);
  }
  if ('issueDate' in raw) {
    out.issueDate =
      typeof raw.issueDate === 'string'
        ? raw.issueDate.trim().slice(0, 10) || null
        : (raw.issueDate ?? null);
  }
  if ('expiryDate' in raw) {
    out.expiryDate =
      typeof raw.expiryDate === 'string'
        ? raw.expiryDate.trim().slice(0, 10) || null
        : (raw.expiryDate ?? null);
  }
  if ('privateFileKey' in raw || 'remotePrivateKey' in raw) {
    const k = 'privateFileKey' in raw ? raw.privateFileKey : raw.remotePrivateKey;
    out.privateFileKey = typeof k === 'string' ? k.trim() || null : (k ?? null);
  }
  return out;
}

function normalizeSeaBaseSnapshot(
  raw?: Record<string, unknown> | null,
): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const out: Record<string, unknown> = {};
  for (const field of SEA_MERGE_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(raw, field)) continue;
    const val = raw[field];
    if (field === 'signOnDate' || field === 'signOffDate') {
      out[field] =
        typeof val === 'string'
          ? val.trim().slice(0, 10) || (field === 'signOffDate' ? null : '')
          : (val ?? null);
    } else if (
      field === 'imoOrVrNumber' ||
      field === 'flagState' ||
      field === 'mainEngineMake' ||
      field === 'companyName'
    ) {
      out[field] = typeof val === 'string' ? val.trim() || null : (val ?? null);
    } else if (field === 'vesselName' || field === 'vesselTypeCode' || field === 'rankCode') {
      out[field] = typeof val === 'string' ? val.trim() : val;
    } else if (field === 'dwt' || field === 'grt' || field === 'engineKw') {
      out[field] = typeof val === 'number' ? val : (val ?? null);
    } else {
      out[field] = val;
    }
  }
  return out;
}

function cleanExtractedCvText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_CV_EXTRACTED_CHARS)
    .trim();
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|li|tr|h[1-6]|section|article|header|footer)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function buildCvJsonReadableSummary(obj: Record<string, unknown>): string {
  const lines: string[] = [];
  const pushField = (label: string, val: unknown) => {
    if (typeof val === 'string' && val.trim()) {
      lines.push(`${label}: ${val.trim()}`);
    } else if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      lines.push(`${label}: ${val}`);
    }
  };

  pushField('Tiêu đề CV', obj.cvTitle);
  pushField('Họ và tên', obj.fullName);
  pushField('Chức danh', obj.targetPositionTitle || obj.rankCode);
  pushField('Mã chức danh', obj.rankCode);
  pushField('Hạng bằng chuyên môn', obj.certificateGradeText);
  pushField('Số điện thoại', obj.phone);
  pushField('Email', obj.email);
  pushField('Ngày sinh', obj.dateOfBirth);
  pushField('Địa chỉ', obj.addressText);
  pushField('Sổ thuyền viên', obj.seamanBookNumber);
  pushField('Hộ chiếu', obj.passportNumber);
  pushField('Ngày sẵn sàng nhận tàu', obj.readyToJoinDate || obj.availabilityText);
  pushField('Mức lương mong muốn', obj.expectedSalaryText || obj.expectedSalaryMin);
  pushField('Giới thiệu bản thân', obj.summaryText);

  if (Array.isArray(obj.experiences) && obj.experiences.length > 0) {
    lines.push('\nKinh nghiệm đi biển:');
    for (const exp of obj.experiences) {
      if (!exp || typeof exp !== 'object') continue;
      const e = exp as Record<string, unknown>;
      const parts = [
        e.vesselOrCompany,
        e.roleTitle || e.rankCode,
        e.vesselSpecs || e.vesselTypeCode,
        typeof e.monthsServed === 'number' ? `${e.monthsServed} tháng` : e.periodText,
        e.achievementsText,
      ]
        .filter((x) => typeof x === 'string' && x.trim())
        .join(' - ');
      if (parts) lines.push(`- ${parts}`);
    }
  }

  if (Array.isArray(obj.certificates) && obj.certificates.length > 0) {
    lines.push('\nChứng chỉ STCW:');
    for (const cert of obj.certificates) {
      if (!cert || typeof cert !== 'object') continue;
      const c = cert as Record<string, unknown>;
      const parts = [c.title || c.certTypeCode, c.certNumber, c.issuer, c.expiryText]
        .filter((x) => typeof x === 'string' && x.trim())
        .join(' | ');
      if (parts) lines.push(`- ${parts}`);
    }
  }

  if (Array.isArray(obj.educations) && obj.educations.length > 0) {
    lines.push('\nĐào tạo:');
    for (const edu of obj.educations) {
      if (!edu || typeof edu !== 'object') continue;
      const ed = edu as Record<string, unknown>;
      const parts = [ed.schoolName, ed.majorTitle, ed.periodText, ed.detailsText]
        .filter((x) => typeof x === 'string' && x.trim())
        .join(' - ');
      if (parts) lines.push(`- ${parts}`);
    }
  }

  if (Array.isArray(obj.skills) && obj.skills.length > 0) {
    lines.push('\nKỹ năng:');
    for (const sk of obj.skills) {
      if (!sk || typeof sk !== 'object') continue;
      const s = sk as Record<string, unknown>;
      const parts = [s.categoryLabel, s.contentText]
        .filter((x) => typeof x === 'string' && x.trim())
        .join(': ');
      if (parts) lines.push(`- ${parts}`);
    }
  }

  return cleanExtractedCvText(lines.join('\n'));
}

function isValidUuid(value: string | undefined | null): boolean {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

function normalizeOptionalDate(value: string | null | undefined, fieldName: string): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const datePart = trimmed.slice(0, 10);
  if (!DATE_YYYY_MM_DD_REGEX.test(datePart) || Number.isNaN(Date.parse(datePart))) {
    throw new BadRequestException(`Ngày ${fieldName} không hợp lệ (định dạng YYYY-MM-DD)`);
  }
  return datePart;
}

function normalizeRequiredDate(value: string, fieldName: string): string {
  const normalized = normalizeOptionalDate(value, fieldName);
  if (!normalized) {
    throw new BadRequestException(`Thiếu ngày ${fieldName}`);
  }
  return normalized;
}

@Injectable()
export class VaultService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDatabase,
    private readonly storageService: StorageService,
    @Optional() private readonly cache?: CacheService,
  ) {}

  // =========================================================================
  // 1. Certificates CRUD
  // =========================================================================

  async listCertificates(seafarerId: string): Promise<SeafarerCertificateDto[]> {
    const rows = await this.db
      .select()
      .from(seafarerCertificates)
      .where(eq(seafarerCertificates.seafarerId, seafarerId))
      .orderBy(desc(seafarerCertificates.updatedAt), desc(seafarerCertificates.createdAt));

    return rows.map((r) => this.mapCertificateRow(r));
  }

  async createCertificate(
    seafarerId: string,
    input: UpsertCertificateInput,
  ): Promise<SeafarerCertificateDto> {
    if (input.privateFileKey) {
      await this.storageService.verifyStoredObject(
        input.privateFileKey,
        `certificates/${seafarerId}/`,
      );
    }

    const issueDate = normalizeOptionalDate(input.issueDate, 'issueDate');
    const expiryDate = normalizeOptionalDate(input.expiryDate, 'expiryDate');

    const created = await this.db.transaction(async (tx) => {
      await this.ensureSeafarerProfileExists(tx, seafarerId);

      const [row] = await tx
        .insert(seafarerCertificates)
        .values({
          seafarerId,
          certTypeCode: input.certTypeCode.trim(),
          certNumber: input.certNumber.trim(),
          issuingAuthority: input.issuingAuthority?.trim() || null,
          issueDate,
          expiryDate,
          privateFileKey: input.privateFileKey?.trim() || null,
          verifyStatus: 'PENDING',
        })
        .returning();

      await this.syncVerifiedCertCodes(tx, seafarerId);
      return row!;
    });

    await this.invalidateTalentsCache();
    return this.mapCertificateRow(created);
  }

  async updateCertificate(
    seafarerId: string,
    certId: string,
    input: UpsertCertificateInput,
  ): Promise<SeafarerCertificateDto> {
    if (!isValidUuid(certId)) {
      throw new NotFoundException('Không tìm thấy chứng chỉ này');
    }

    const [existing] = await this.db
      .select()
      .from(seafarerCertificates)
      .where(eq(seafarerCertificates.id, certId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy chứng chỉ này');
    }
    if (existing.seafarerId !== seafarerId) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa chứng chỉ này');
    }

    const nextFileKey =
      input.privateFileKey !== undefined
        ? input.privateFileKey?.trim() || null
        : existing.privateFileKey;

    if (nextFileKey) {
      await this.storageService.verifyStoredObject(
        nextFileKey,
        `certificates/${seafarerId}/`,
      );
    }

    const issueDate =
      input.issueDate !== undefined
        ? normalizeOptionalDate(input.issueDate, 'issueDate')
        : existing.issueDate
          ? String(existing.issueDate).slice(0, 10)
          : null;
    const expiryDate =
      input.expiryDate !== undefined
        ? normalizeOptionalDate(input.expiryDate, 'expiryDate')
        : existing.expiryDate
          ? String(existing.expiryDate).slice(0, 10)
          : null;
    const nextIssuingAuthority =
      input.issuingAuthority !== undefined
        ? input.issuingAuthority?.trim() || null
        : (existing.issuingAuthority ?? null);
    const nextCertTypeCode = input.certTypeCode.trim();
    const nextCertNumber = input.certNumber.trim();

    const existingIssueDate = existing.issueDate
      ? String(existing.issueDate).slice(0, 10)
      : null;
    const existingExpiryDate = existing.expiryDate
      ? String(existing.expiryDate).slice(0, 10)
      : null;

    const metadataChanged =
      existing.certTypeCode !== nextCertTypeCode ||
      existing.certNumber !== nextCertNumber ||
      (existing.privateFileKey ?? null) !== nextFileKey ||
      existingIssueDate !== issueDate ||
      existingExpiryDate !== expiryDate ||
      (existing.issuingAuthority ?? null) !== nextIssuingAuthority;

    const updated = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(seafarerCertificates)
        .set({
          certTypeCode: nextCertTypeCode,
          certNumber: nextCertNumber,
          issuingAuthority: nextIssuingAuthority,
          issueDate,
          expiryDate,
          privateFileKey: nextFileKey,
          ...(metadataChanged
            ? {
                verifyStatus: 'PENDING' as const,
                verifiedByAdminId: null,
                rejectionReason: null,
              }
            : {}),
          version: (existing.version ?? 1) + 1,
          updatedAt: new Date(),
        })
        .where(eq(seafarerCertificates.id, certId))
        .returning();

      await this.syncVerifiedCertCodes(tx, seafarerId);
      return row!;
    });

    await this.invalidateTalentsCache();
    return this.mapCertificateRow(updated);
  }

  async deleteCertificate(
    seafarerId: string,
    certId: string,
  ): Promise<{ deleted: true; id: string }> {
    if (!isValidUuid(certId)) {
      throw new NotFoundException('Không tìm thấy chứng chỉ này');
    }

    const [existing] = await this.db
      .select({ id: seafarerCertificates.id, seafarerId: seafarerCertificates.seafarerId })
      .from(seafarerCertificates)
      .where(eq(seafarerCertificates.id, certId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy chứng chỉ này');
    }
    if (existing.seafarerId !== seafarerId) {
      throw new ForbiddenException('Bạn không có quyền xóa chứng chỉ này');
    }

    await this.db.transaction(async (tx) => {
      await tx.delete(seafarerCertificates).where(eq(seafarerCertificates.id, certId));
      await this.syncVerifiedCertCodes(tx, seafarerId);
    });

    await this.invalidateTalentsCache();
    return { deleted: true, id: certId };
  }

  // =========================================================================
  // 2. Sea Services CRUD
  // =========================================================================

  async listSeaServices(seafarerId: string): Promise<SeaServiceLogDto[]> {
    const rows = await this.db
      .select({
        id: seaServiceLogs.id,
        seafarerId: seaServiceLogs.seafarerId,
        vesselName: seaServiceLogs.vesselName,
        vesselTypeCode: seaServiceLogs.vesselTypeCode,
        imoOrVrNumber: seaServiceLogs.imoOrVrNumber,
        flagState: seaServiceLogs.flagState,
        dwt: seaServiceLogs.dwt,
        grt: seaServiceLogs.grt,
        engineKw: seaServiceLogs.engineKw,
        mainEngineMake: seaServiceLogs.mainEngineMake,
        rankCode: seaServiceLogs.rankCode,
        companyName: seaServiceLogs.companyName,
        signOnDate: seaServiceLogs.signOnDate,
        signOffDate: seaServiceLogs.signOffDate,
        monthsServed: seaServiceLogs.monthsServed,
        endorsementStatus: seaServiceLogs.endorsementStatus,
        endorsedByCompanyId: seaServiceLogs.endorsedByCompanyId,
        endorsedByCompanyName: companies.name,
        endorsedAt: seaServiceLogs.endorsedAt,
        applicationId: seaServiceLogs.applicationId,
        version: seaServiceLogs.version,
        createdAt: seaServiceLogs.createdAt,
        updatedAt: seaServiceLogs.updatedAt,
      })
      .from(seaServiceLogs)
      .leftJoin(companies, eq(seaServiceLogs.endorsedByCompanyId, companies.id))
      .where(eq(seaServiceLogs.seafarerId, seafarerId))
      .orderBy(desc(seaServiceLogs.signOnDate), desc(seaServiceLogs.createdAt));

    return rows.map((r) => this.mapSeaServiceRow(r));
  }

  async createSeaService(
    seafarerId: string,
    input: SeaServiceLogInput,
  ): Promise<SeaServiceLogDto> {
    const signOnDate = normalizeRequiredDate(input.signOnDate, 'signOnDate');
    const signOffDate = normalizeOptionalDate(input.signOffDate, 'signOffDate');

    const createdId = await this.db.transaction(async (tx) => {
      await this.ensureSeafarerProfileExists(tx, seafarerId);

      const [row] = await tx
        .insert(seaServiceLogs)
        .values({
          seafarerId,
          vesselName: input.vesselName.trim(),
          vesselTypeCode: input.vesselTypeCode.trim(),
          imoOrVrNumber: input.imoOrVrNumber?.trim() || null,
          flagState: input.flagState?.trim() || null,
          dwt: input.dwt ?? null,
          grt: input.grt ?? null,
          engineKw: input.engineKw ?? null,
          mainEngineMake: input.mainEngineMake?.trim() || null,
          rankCode: input.rankCode.trim(),
          companyName: input.companyName?.trim() || null,
          signOnDate,
          signOffDate,
          monthsServed: input.monthsServed,
          endorsementStatus: 'UNVERIFIED',
        })
        .returning({ id: seaServiceLogs.id });

      await this.recomputeTotalSeaMonths(tx, seafarerId);
      return row!.id;
    });

    await this.invalidateTalentsCache();
    const list = await this.listSeaServices(seafarerId);
    const found = list.find((s) => s.id === createdId);
    if (!found) {
      throw new NotFoundException('Không tìm thấy nhật ký đi biển vừa tạo');
    }
    return found;
  }

  async updateSeaService(
    seafarerId: string,
    logId: string,
    input: SeaServiceLogInput,
  ): Promise<SeaServiceLogDto> {
    if (!isValidUuid(logId)) {
      throw new NotFoundException('Không tìm thấy nhật ký đi biển này');
    }

    const [existing] = await this.db
      .select({
        id: seaServiceLogs.id,
        seafarerId: seaServiceLogs.seafarerId,
        version: seaServiceLogs.version,
      })
      .from(seaServiceLogs)
      .where(eq(seaServiceLogs.id, logId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy nhật ký đi biển này');
    }
    if (existing.seafarerId !== seafarerId) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa nhật ký đi biển này');
    }

    const signOnDate = normalizeRequiredDate(input.signOnDate, 'signOnDate');
    const signOffDate = normalizeOptionalDate(input.signOffDate, 'signOffDate');

    await this.db.transaction(async (tx) => {
      await tx
        .update(seaServiceLogs)
        .set({
          vesselName: input.vesselName.trim(),
          vesselTypeCode: input.vesselTypeCode.trim(),
          imoOrVrNumber: input.imoOrVrNumber?.trim() || null,
          flagState: input.flagState?.trim() || null,
          dwt: input.dwt ?? null,
          grt: input.grt ?? null,
          engineKw: input.engineKw ?? null,
          mainEngineMake: input.mainEngineMake?.trim() || null,
          rankCode: input.rankCode.trim(),
          companyName: input.companyName?.trim() || null,
          signOnDate,
          signOffDate,
          monthsServed: input.monthsServed,
          version: (existing.version ?? 1) + 1,
          updatedAt: new Date(),
        })
        .where(eq(seaServiceLogs.id, logId));

      await this.recomputeTotalSeaMonths(tx, seafarerId);
    });

    await this.invalidateTalentsCache();
    const list = await this.listSeaServices(seafarerId);
    const found = list.find((s) => s.id === logId);
    if (!found) {
      throw new NotFoundException('Không tìm thấy nhật ký đi biển này');
    }
    return found;
  }

  async deleteSeaService(
    seafarerId: string,
    logId: string,
  ): Promise<{ deleted: true; id: string }> {
    if (!isValidUuid(logId)) {
      throw new NotFoundException('Không tìm thấy nhật ký đi biển này');
    }

    const [existing] = await this.db
      .select({ id: seaServiceLogs.id, seafarerId: seaServiceLogs.seafarerId })
      .from(seaServiceLogs)
      .where(eq(seaServiceLogs.id, logId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy nhật ký đi biển này');
    }
    if (existing.seafarerId !== seafarerId) {
      throw new ForbiddenException('Bạn không có quyền xóa nhật ký đi biển này');
    }

    await this.db.transaction(async (tx) => {
      await tx.delete(seaServiceLogs).where(eq(seaServiceLogs.id, logId));
      await this.recomputeTotalSeaMonths(tx, seafarerId);
    });

    await this.invalidateTalentsCache();
    return { deleted: true, id: logId };
  }

  // =========================================================================
  // 3. Saved Jobs
  // =========================================================================

  async listSavedJobs(seafarerId: string): Promise<{
    savedJobIds: string[];
    items: Array<{ id: string; jobId: string; createdAt: string }>;
  }> {
    const rows = await this.db
      .select({
        id: seafarerSavedJobs.id,
        jobId: seafarerSavedJobs.jobId,
        createdAt: seafarerSavedJobs.createdAt,
      })
      .from(seafarerSavedJobs)
      .where(eq(seafarerSavedJobs.seafarerId, seafarerId))
      .orderBy(desc(seafarerSavedJobs.createdAt));

    return {
      savedJobIds: rows.map((r) => r.jobId),
      items: rows.map((r) => ({
        id: r.id,
        jobId: r.jobId,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  async saveJob(
    seafarerId: string,
    jobId: string,
  ): Promise<{ saved: true; jobId: string; savedJobIds: string[] }> {
    if (!isValidUuid(jobId)) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng này');
    }

    const [job] = await this.db
      .select({ id: jobPosts.id })
      .from(jobPosts)
      .where(eq(jobPosts.id, jobId))
      .limit(1);

    if (!job) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng này');
    }

    await this.db
      .insert(seafarerSavedJobs)
      .values({ seafarerId, jobId })
      .onConflictDoNothing();

    const { savedJobIds } = await this.listSavedJobs(seafarerId);
    return { saved: true, jobId, savedJobIds };
  }

  async unsaveJob(
    seafarerId: string,
    jobId: string,
  ): Promise<{ deleted: true; jobId: string; savedJobIds: string[] }> {
    if (!isValidUuid(jobId)) {
      throw new NotFoundException('Không tìm thấy tin tuyển dụng này');
    }

    await this.db
      .delete(seafarerSavedJobs)
      .where(
        and(
          eq(seafarerSavedJobs.seafarerId, seafarerId),
          eq(seafarerSavedJobs.jobId, jobId),
        ),
      );

    const { savedJobIds } = await this.listSavedJobs(seafarerId);
    return { deleted: true, jobId, savedJobIds };
  }

  // =========================================================================
  // 4. Two-way Cloud Vault Batch Sync (idempotent + clientTempId mapping)
  // =========================================================================

  async syncVaultBatch(
    seafarerId: string,
    input: VaultSyncBatchInput,
  ): Promise<VaultSyncResponseDto> {
    // Verify any S3 file keys up front before opening transaction
    for (const item of input.certificates) {
      if (!item.deleted && item.privateFileKey) {
        await this.storageService.verifyStoredObject(
          item.privateFileKey,
          `certificates/${seafarerId}/`,
        );
      }
    }

    const idMappings: Record<string, string> = {};
    const conflicts: SyncConflictItemDto[] = [];
    const forceDeleteCertSet = new Set(input.forceDeleteCertificateIds ?? []);
    const forceDeleteSeaSet = new Set(input.forceDeleteSeaServiceIds ?? []);
    const now = new Date();

    await this.db.transaction(async (tx) => {
      await this.ensureSeafarerProfileExists(tx, seafarerId);

      // 4a. Explicit certificate deletions (with DELETE_MODIFIED conflict detection)
      const certDeleteIds = new Set<string>(
        (input.deletedCertificateIds ?? []).filter((id): id is string => isValidUuid(id)),
      );
      const deletedCertItemBaseVersions = new Map<string, number>();
      for (const item of input.certificates) {
        if (item.deleted && item.id && isValidUuid(item.id)) {
          certDeleteIds.add(item.id);
          if (typeof item.baseVersion === 'number') {
            deletedCertItemBaseVersions.set(item.id, item.baseVersion);
          }
          if (item.forceResolution === 'CLIENT_WINS') {
            forceDeleteCertSet.add(item.id);
          }
        }
      }
      if (certDeleteIds.size > 0) {
        const existingToDelete = await tx
          .select()
          .from(seafarerCertificates)
          .where(
            and(
              eq(seafarerCertificates.seafarerId, seafarerId),
              inArray(seafarerCertificates.id, Array.from(certDeleteIds)),
            ),
          );

        const safeCertDeleteIds: string[] = [];
        for (const row of existingToDelete) {
          const baseVer =
            input.deletedCertificateBaseVersions?.[row.id] ??
            deletedCertItemBaseVersions.get(row.id);
          if (
            !forceDeleteCertSet.has(row.id) &&
            typeof baseVer === 'number' &&
            baseVer < row.version
          ) {
            conflicts.push({
              conflictId: `conflict_cert_del_${row.id}_v${row.version}`,
              entityType: 'CERTIFICATE',
              entityId: row.id,
              kind: 'DELETE_MODIFIED',
              labelVi: `${row.certTypeCode} (${row.certNumber})`,
              serverVersion: row.version,
              clientBaseVersion: baseVer,
              conflictingFields: [],
              clientRecord: null,
              serverRecord: this.mapCertificateRow(row) as unknown as Record<string, unknown>,
              detectedAt: now.toISOString(),
            });
          } else {
            safeCertDeleteIds.push(row.id);
          }
        }

        if (safeCertDeleteIds.length > 0) {
          await tx
            .delete(seafarerCertificates)
            .where(
              and(
                eq(seafarerCertificates.seafarerId, seafarerId),
                inArray(seafarerCertificates.id, safeCertDeleteIds),
              ),
            );
        }
      }

      // 4b. Upsert certificates (with 3-way merge & MODIFY_DELETED conflict detection)
      for (const item of input.certificates) {
        if (item.deleted) continue;

        const certTypeCode = item.certTypeCode.trim();
        const certNumber = item.certNumber.trim();
        const issuingAuthority = item.issuingAuthority?.trim() || null;
        const issueDate = normalizeOptionalDate(item.issueDate, 'issueDate');
        const expiryDate = normalizeOptionalDate(item.expiryDate, 'expiryDate');
        const privateFileKey = item.privateFileKey?.trim() || null;

        const tempKey =
          item.clientTempId?.trim() ||
          (item.id && !isValidUuid(item.id) ? item.id.trim() : undefined);

        if (item.id && isValidUuid(item.id)) {
          const [existing] = await tx
            .select()
            .from(seafarerCertificates)
            .where(eq(seafarerCertificates.id, item.id))
            .limit(1);

          if (existing) {
            if (existing.seafarerId !== seafarerId) {
              throw new ForbiddenException('Không có quyền cập nhật chứng chỉ của người khác');
            }
            if (item.forceResolution === 'SERVER_WINS') {
              if (tempKey) {
                idMappings[tempKey] = existing.id;
              }
              continue;
            }

            const existingIssueDate = existing.issueDate
              ? String(existing.issueDate).slice(0, 10)
              : null;
            const existingExpiryDate = existing.expiryDate
              ? String(existing.expiryDate).slice(0, 10)
              : null;
            const nextFileKey =
              item.privateFileKey !== undefined
                ? privateFileKey
                : (existing.privateFileKey ?? null);
            const nextIssuingAuthority =
              item.issuingAuthority !== undefined
                ? issuingAuthority
                : (existing.issuingAuthority ?? null);
            const nextIssueDate = item.issueDate !== undefined ? issueDate : existingIssueDate;
            const nextExpiryDate = item.expiryDate !== undefined ? expiryDate : existingExpiryDate;

            const serverObj = {
              certTypeCode: existing.certTypeCode,
              certNumber: existing.certNumber,
              issuingAuthority: existing.issuingAuthority ?? null,
              issueDate: existingIssueDate,
              expiryDate: existingExpiryDate,
              privateFileKey: existing.privateFileKey ?? null,
            };
            const clientObj = {
              certTypeCode,
              certNumber,
              issuingAuthority: nextIssuingAuthority,
              issueDate: nextIssueDate,
              expiryDate: nextExpiryDate,
              privateFileKey: nextFileKey,
            };

            if (
              typeof item.baseVersion === 'number' &&
              item.forceResolution !== 'CLIENT_WINS' &&
              item.baseVersion < existing.version
            ) {
              const mergeRes = threeWayMergeRecord({
                fields: CERT_MERGE_FIELDS,
                baseSnapshot: normalizeCertBaseSnapshot(item.baseSnapshot),
                serverRecord: serverObj,
                clientRecord: clientObj,
              });

              if (mergeRes.hasConflict) {
                conflicts.push({
                  conflictId: `conflict_cert_${existing.id}_v${existing.version}`,
                  entityType: 'CERTIFICATE',
                  entityId: existing.id,
                  kind: 'FIELD_CONFLICT',
                  labelVi: `${existing.certTypeCode} (${existing.certNumber})`,
                  serverVersion: existing.version,
                  clientBaseVersion: item.baseVersion,
                  conflictingFields: mergeRes.conflictingFields,
                  clientRecord: { id: existing.id, ...clientObj },
                  serverRecord: this.mapCertificateRow(existing) as unknown as Record<
                    string,
                    unknown
                  >,
                  detectedAt: now.toISOString(),
                });
                if (tempKey) {
                  idMappings[tempKey] = existing.id;
                }
                continue;
              }

              const merged = mergeRes.merged;
              const mergedChanged =
                serverObj.certTypeCode !== merged.certTypeCode ||
                serverObj.certNumber !== merged.certNumber ||
                serverObj.privateFileKey !== merged.privateFileKey ||
                serverObj.issueDate !== merged.issueDate ||
                serverObj.expiryDate !== merged.expiryDate ||
                serverObj.issuingAuthority !== merged.issuingAuthority;

              if (mergedChanged) {
                await tx
                  .update(seafarerCertificates)
                  .set({
                    certTypeCode: merged.certTypeCode,
                    certNumber: merged.certNumber,
                    issuingAuthority: merged.issuingAuthority,
                    issueDate: merged.issueDate,
                    expiryDate: merged.expiryDate,
                    privateFileKey: merged.privateFileKey,
                    verifyStatus: 'PENDING' as const,
                    verifiedByAdminId: null,
                    rejectionReason: null,
                    version: existing.version + 1,
                    updatedAt: now,
                  })
                  .where(eq(seafarerCertificates.id, existing.id));
              }

              if (tempKey) {
                idMappings[tempKey] = existing.id;
              }
              continue;
            }

            const metadataChanged =
              serverObj.certTypeCode !== clientObj.certTypeCode ||
              serverObj.certNumber !== clientObj.certNumber ||
              serverObj.privateFileKey !== clientObj.privateFileKey ||
              serverObj.issueDate !== clientObj.issueDate ||
              serverObj.expiryDate !== clientObj.expiryDate ||
              serverObj.issuingAuthority !== clientObj.issuingAuthority;

            if (metadataChanged || item.forceResolution === 'CLIENT_WINS') {
              await tx
                .update(seafarerCertificates)
                .set({
                  certTypeCode: clientObj.certTypeCode,
                  certNumber: clientObj.certNumber,
                  issuingAuthority: clientObj.issuingAuthority,
                  issueDate: clientObj.issueDate,
                  expiryDate: clientObj.expiryDate,
                  privateFileKey: clientObj.privateFileKey,
                  ...(metadataChanged
                    ? {
                        verifyStatus: 'PENDING' as const,
                        verifiedByAdminId: null,
                        rejectionReason: null,
                      }
                    : {}),
                  version: existing.version + 1,
                  updatedAt: now,
                })
                .where(eq(seafarerCertificates.id, existing.id));
            }

            if (tempKey) {
              idMappings[tempKey] = existing.id;
            }
            continue;
          }

          // Existing UUID row not found in DB
          if (item.forceResolution === 'SERVER_WINS') {
            continue;
          }
          if (typeof item.baseVersion === 'number' && item.forceResolution !== 'CLIENT_WINS') {
            conflicts.push({
              conflictId: `conflict_cert_moddel_${item.id}_v${item.baseVersion + 1}`,
              entityType: 'CERTIFICATE',
              entityId: item.id,
              kind: 'MODIFY_DELETED',
              labelVi: `${certTypeCode} (${certNumber})`,
              serverVersion: item.baseVersion + 1,
              clientBaseVersion: item.baseVersion,
              conflictingFields: [],
              clientRecord: {
                id: item.id,
                certTypeCode,
                certNumber,
                issuingAuthority,
                issueDate,
                expiryDate,
                privateFileKey,
              },
              serverRecord: null,
              detectedAt: now.toISOString(),
            });
            continue;
          }
        }

        // Idempotent match by (seafarerId, certTypeCode, certNumber)
        const [matched] = await tx
          .select()
          .from(seafarerCertificates)
          .where(
            and(
              eq(seafarerCertificates.seafarerId, seafarerId),
              eq(seafarerCertificates.certTypeCode, certTypeCode),
              eq(seafarerCertificates.certNumber, certNumber),
            ),
          )
          .limit(1);

        if (matched) {
          const nextFileKey =
            item.privateFileKey !== undefined ? privateFileKey : matched.privateFileKey;
          const nextIssuingAuthority =
            item.issuingAuthority !== undefined
              ? issuingAuthority
              : (matched.issuingAuthority ?? null);
          const nextIssueDate =
            item.issueDate !== undefined
              ? issueDate
              : matched.issueDate
                ? String(matched.issueDate).slice(0, 10)
                : null;
          const nextExpiryDate =
            item.expiryDate !== undefined
              ? expiryDate
              : matched.expiryDate
                ? String(matched.expiryDate).slice(0, 10)
                : null;
          const matchedIssueDate = matched.issueDate
            ? String(matched.issueDate).slice(0, 10)
            : null;
          const matchedExpiryDate = matched.expiryDate
            ? String(matched.expiryDate).slice(0, 10)
            : null;

          const metadataChanged =
            (matched.privateFileKey ?? null) !== (nextFileKey ?? null) ||
            matchedIssueDate !== nextIssueDate ||
            matchedExpiryDate !== nextExpiryDate ||
            (matched.issuingAuthority ?? null) !== nextIssuingAuthority;

          if (metadataChanged) {
            await tx
              .update(seafarerCertificates)
              .set({
                issuingAuthority: nextIssuingAuthority,
                issueDate: nextIssueDate,
                expiryDate: nextExpiryDate,
                privateFileKey: nextFileKey,
                verifyStatus: 'PENDING' as const,
                verifiedByAdminId: null,
                rejectionReason: null,
                version: matched.version + 1,
                updatedAt: now,
              })
              .where(eq(seafarerCertificates.id, matched.id));
          }

          if (tempKey) {
            idMappings[tempKey] = matched.id;
          } else if (item.id && isValidUuid(item.id)) {
            idMappings[item.id] = matched.id;
          }
        } else {
          const [inserted] = await tx
            .insert(seafarerCertificates)
            .values({
              seafarerId,
              certTypeCode,
              certNumber,
              issuingAuthority,
              issueDate,
              expiryDate,
              privateFileKey,
              verifyStatus: 'PENDING',
            })
            .returning({ id: seafarerCertificates.id });

          if (tempKey && inserted) {
            idMappings[tempKey] = inserted.id;
          } else if (item.id && isValidUuid(item.id) && inserted) {
            idMappings[item.id] = inserted.id;
          }
        }
      }

      // 4c. Explicit sea service deletions (with DELETE_MODIFIED conflict detection)
      const seaDeleteIds = new Set<string>(
        (input.deletedSeaServiceIds ?? []).filter((id): id is string => isValidUuid(id)),
      );
      const deletedSeaItemBaseVersions = new Map<string, number>();
      for (const item of input.seaServices) {
        if (item.deleted && item.id && isValidUuid(item.id)) {
          seaDeleteIds.add(item.id);
          if (typeof item.baseVersion === 'number') {
            deletedSeaItemBaseVersions.set(item.id, item.baseVersion);
          }
          if (item.forceResolution === 'CLIENT_WINS') {
            forceDeleteSeaSet.add(item.id);
          }
        }
      }
      if (seaDeleteIds.size > 0) {
        const existingSeaToDelete = await tx
          .select({
            id: seaServiceLogs.id,
            seafarerId: seaServiceLogs.seafarerId,
            vesselName: seaServiceLogs.vesselName,
            vesselTypeCode: seaServiceLogs.vesselTypeCode,
            imoOrVrNumber: seaServiceLogs.imoOrVrNumber,
            flagState: seaServiceLogs.flagState,
            dwt: seaServiceLogs.dwt,
            grt: seaServiceLogs.grt,
            engineKw: seaServiceLogs.engineKw,
            mainEngineMake: seaServiceLogs.mainEngineMake,
            rankCode: seaServiceLogs.rankCode,
            companyName: seaServiceLogs.companyName,
            signOnDate: seaServiceLogs.signOnDate,
            signOffDate: seaServiceLogs.signOffDate,
            monthsServed: seaServiceLogs.monthsServed,
            endorsementStatus: seaServiceLogs.endorsementStatus,
            endorsedByCompanyId: seaServiceLogs.endorsedByCompanyId,
            endorsedByCompanyName: companies.name,
            endorsedAt: seaServiceLogs.endorsedAt,
            applicationId: seaServiceLogs.applicationId,
            version: seaServiceLogs.version,
            createdAt: seaServiceLogs.createdAt,
            updatedAt: seaServiceLogs.updatedAt,
          })
          .from(seaServiceLogs)
          .leftJoin(companies, eq(seaServiceLogs.endorsedByCompanyId, companies.id))
          .where(
            and(
              eq(seaServiceLogs.seafarerId, seafarerId),
              inArray(seaServiceLogs.id, Array.from(seaDeleteIds)),
            ),
          );

        const safeSeaDeleteIds: string[] = [];
        for (const row of existingSeaToDelete) {
          const baseVer =
            input.deletedSeaServiceBaseVersions?.[row.id] ??
            deletedSeaItemBaseVersions.get(row.id);
          if (
            !forceDeleteSeaSet.has(row.id) &&
            typeof baseVer === 'number' &&
            baseVer < row.version
          ) {
            conflicts.push({
              conflictId: `conflict_sea_del_${row.id}_v${row.version}`,
              entityType: 'SEA_SERVICE',
              entityId: row.id,
              kind: 'DELETE_MODIFIED',
              labelVi: `${row.vesselName} (${row.rankCode})`,
              serverVersion: row.version,
              clientBaseVersion: baseVer,
              conflictingFields: [],
              clientRecord: null,
              serverRecord: this.mapSeaServiceRow(row) as unknown as Record<string, unknown>,
              detectedAt: now.toISOString(),
            });
          } else {
            safeSeaDeleteIds.push(row.id);
          }
        }

        if (safeSeaDeleteIds.length > 0) {
          await tx
            .delete(seaServiceLogs)
            .where(
              and(
                eq(seaServiceLogs.seafarerId, seafarerId),
                inArray(seaServiceLogs.id, safeSeaDeleteIds),
              ),
            );
        }
      }

      // 4d. Upsert sea services (with 3-way merge & MODIFY_DELETED conflict detection)
      for (const item of input.seaServices) {
        if (item.deleted) continue;

        const vesselName = item.vesselName.trim();
        const vesselTypeCode = item.vesselTypeCode.trim();
        const rankCode = item.rankCode.trim();
        const signOnDate = normalizeRequiredDate(item.signOnDate, 'signOnDate');
        const signOffDate = normalizeOptionalDate(item.signOffDate, 'signOffDate');

        const tempKey =
          item.clientTempId?.trim() ||
          (item.id && !isValidUuid(item.id) ? item.id.trim() : undefined);

        if (item.id && isValidUuid(item.id)) {
          const [existing] = await tx
            .select({
              id: seaServiceLogs.id,
              seafarerId: seaServiceLogs.seafarerId,
              vesselName: seaServiceLogs.vesselName,
              vesselTypeCode: seaServiceLogs.vesselTypeCode,
              imoOrVrNumber: seaServiceLogs.imoOrVrNumber,
              flagState: seaServiceLogs.flagState,
              dwt: seaServiceLogs.dwt,
              grt: seaServiceLogs.grt,
              engineKw: seaServiceLogs.engineKw,
              mainEngineMake: seaServiceLogs.mainEngineMake,
              rankCode: seaServiceLogs.rankCode,
              companyName: seaServiceLogs.companyName,
              signOnDate: seaServiceLogs.signOnDate,
              signOffDate: seaServiceLogs.signOffDate,
              monthsServed: seaServiceLogs.monthsServed,
              endorsementStatus: seaServiceLogs.endorsementStatus,
              endorsedByCompanyId: seaServiceLogs.endorsedByCompanyId,
              endorsedByCompanyName: companies.name,
              endorsedAt: seaServiceLogs.endorsedAt,
              applicationId: seaServiceLogs.applicationId,
              version: seaServiceLogs.version,
              createdAt: seaServiceLogs.createdAt,
              updatedAt: seaServiceLogs.updatedAt,
            })
            .from(seaServiceLogs)
            .leftJoin(companies, eq(seaServiceLogs.endorsedByCompanyId, companies.id))
            .where(eq(seaServiceLogs.id, item.id))
            .limit(1);

          if (existing) {
            if (existing.seafarerId !== seafarerId) {
              throw new ForbiddenException('Không có quyền cập nhật nhật ký của người khác');
            }
            if (item.forceResolution === 'SERVER_WINS') {
              if (tempKey) {
                idMappings[tempKey] = existing.id;
              }
              continue;
            }

            const existingSignOn = String(existing.signOnDate).slice(0, 10);
            const existingSignOff = existing.signOffDate
              ? String(existing.signOffDate).slice(0, 10)
              : null;

            const serverObj = {
              vesselName: existing.vesselName,
              vesselTypeCode: existing.vesselTypeCode,
              imoOrVrNumber: existing.imoOrVrNumber ?? null,
              flagState: existing.flagState ?? null,
              dwt: existing.dwt ?? null,
              grt: existing.grt ?? null,
              engineKw: existing.engineKw ?? null,
              mainEngineMake: existing.mainEngineMake ?? null,
              rankCode: existing.rankCode,
              companyName: existing.companyName ?? null,
              signOnDate: existingSignOn,
              signOffDate: existingSignOff,
              monthsServed: existing.monthsServed,
            };

            const clientObj = {
              vesselName,
              vesselTypeCode,
              imoOrVrNumber:
                item.imoOrVrNumber !== undefined
                  ? item.imoOrVrNumber?.trim() || null
                  : serverObj.imoOrVrNumber,
              flagState:
                item.flagState !== undefined ? item.flagState?.trim() || null : serverObj.flagState,
              dwt: item.dwt !== undefined ? (item.dwt ?? null) : serverObj.dwt,
              grt: item.grt !== undefined ? (item.grt ?? null) : serverObj.grt,
              engineKw:
                item.engineKw !== undefined ? (item.engineKw ?? null) : serverObj.engineKw,
              mainEngineMake:
                item.mainEngineMake !== undefined
                  ? item.mainEngineMake?.trim() || null
                  : serverObj.mainEngineMake,
              rankCode,
              companyName:
                item.companyName !== undefined
                  ? item.companyName?.trim() || null
                  : serverObj.companyName,
              signOnDate,
              signOffDate: item.signOffDate !== undefined ? signOffDate : serverObj.signOffDate,
              monthsServed: item.monthsServed,
            };

            if (
              typeof item.baseVersion === 'number' &&
              item.forceResolution !== 'CLIENT_WINS' &&
              item.baseVersion < existing.version
            ) {
              const mergeRes = threeWayMergeRecord({
                fields: SEA_MERGE_FIELDS,
                baseSnapshot: normalizeSeaBaseSnapshot(item.baseSnapshot),
                serverRecord: serverObj,
                clientRecord: clientObj,
              });

              if (mergeRes.hasConflict) {
                conflicts.push({
                  conflictId: `conflict_sea_${existing.id}_v${existing.version}`,
                  entityType: 'SEA_SERVICE',
                  entityId: existing.id,
                  kind: 'FIELD_CONFLICT',
                  labelVi: `${existing.vesselName} (${existing.rankCode})`,
                  serverVersion: existing.version,
                  clientBaseVersion: item.baseVersion,
                  conflictingFields: mergeRes.conflictingFields,
                  clientRecord: { id: existing.id, ...clientObj },
                  serverRecord: this.mapSeaServiceRow(existing) as unknown as Record<
                    string,
                    unknown
                  >,
                  detectedAt: now.toISOString(),
                });
                if (tempKey) {
                  idMappings[tempKey] = existing.id;
                }
                continue;
              }

              const merged = mergeRes.merged;
              const mergedChanged = SEA_MERGE_FIELDS.some(
                (f) => serverObj[f] !== merged[f],
              );

              if (mergedChanged) {
                await tx
                  .update(seaServiceLogs)
                  .set({
                    ...merged,
                    version: existing.version + 1,
                    updatedAt: now,
                  })
                  .where(eq(seaServiceLogs.id, existing.id));
              }

              if (tempKey) {
                idMappings[tempKey] = existing.id;
              }
              continue;
            }

            const seaChanged = SEA_MERGE_FIELDS.some((f) => serverObj[f] !== clientObj[f]);
            if (seaChanged || item.forceResolution === 'CLIENT_WINS') {
              await tx
                .update(seaServiceLogs)
                .set({
                  ...clientObj,
                  version: existing.version + 1,
                  updatedAt: now,
                })
                .where(eq(seaServiceLogs.id, existing.id));
            }

            if (tempKey) {
              idMappings[tempKey] = existing.id;
            }
            continue;
          }

          // Existing UUID row not found in DB
          if (item.forceResolution === 'SERVER_WINS') {
            continue;
          }
          if (typeof item.baseVersion === 'number' && item.forceResolution !== 'CLIENT_WINS') {
            conflicts.push({
              conflictId: `conflict_sea_moddel_${item.id}_v${item.baseVersion + 1}`,
              entityType: 'SEA_SERVICE',
              entityId: item.id,
              kind: 'MODIFY_DELETED',
              labelVi: `${vesselName} (${rankCode})`,
              serverVersion: item.baseVersion + 1,
              clientBaseVersion: item.baseVersion,
              conflictingFields: [],
              clientRecord: {
                id: item.id,
                vesselName,
                vesselTypeCode,
                imoOrVrNumber: item.imoOrVrNumber?.trim() || null,
                flagState: item.flagState?.trim() || null,
                dwt: item.dwt ?? null,
                grt: item.grt ?? null,
                engineKw: item.engineKw ?? null,
                mainEngineMake: item.mainEngineMake?.trim() || null,
                rankCode,
                companyName: item.companyName?.trim() || null,
                signOnDate,
                signOffDate,
                monthsServed: item.monthsServed,
              },
              serverRecord: null,
              detectedAt: now.toISOString(),
            });
            continue;
          }
        }

        const [matched] = await tx
          .select()
          .from(seaServiceLogs)
          .where(
            and(
              eq(seaServiceLogs.seafarerId, seafarerId),
              eq(seaServiceLogs.vesselName, vesselName),
              eq(seaServiceLogs.rankCode, rankCode),
              eq(seaServiceLogs.signOnDate, signOnDate),
            ),
          )
          .limit(1);

        if (matched) {
          const matchedSignOff = matched.signOffDate
            ? String(matched.signOffDate).slice(0, 10)
            : null;
          const nextImo = item.imoOrVrNumber?.trim() || null;
          const nextFlag = item.flagState?.trim() || null;
          const nextDwt = item.dwt ?? null;
          const nextGrt = item.grt ?? null;
          const nextEngineKw = item.engineKw ?? null;
          const nextEngineMake = item.mainEngineMake?.trim() || null;
          const nextCompany = item.companyName?.trim() || null;

          const matchedChanged =
            matched.vesselTypeCode !== vesselTypeCode ||
            (matched.imoOrVrNumber ?? null) !== nextImo ||
            (matched.flagState ?? null) !== nextFlag ||
            (matched.dwt ?? null) !== nextDwt ||
            (matched.grt ?? null) !== nextGrt ||
            (matched.engineKw ?? null) !== nextEngineKw ||
            (matched.mainEngineMake ?? null) !== nextEngineMake ||
            (matched.companyName ?? null) !== nextCompany ||
            matchedSignOff !== signOffDate ||
            matched.monthsServed !== item.monthsServed;

          if (matchedChanged) {
            await tx
              .update(seaServiceLogs)
              .set({
                vesselTypeCode,
                imoOrVrNumber: nextImo,
                flagState: nextFlag,
                dwt: nextDwt,
                grt: nextGrt,
                engineKw: nextEngineKw,
                mainEngineMake: nextEngineMake,
                companyName: nextCompany,
                signOffDate,
                monthsServed: item.monthsServed,
                version: matched.version + 1,
                updatedAt: now,
              })
              .where(eq(seaServiceLogs.id, matched.id));
          }

          if (tempKey) {
            idMappings[tempKey] = matched.id;
          } else if (item.id && isValidUuid(item.id)) {
            idMappings[item.id] = matched.id;
          }
        } else {
          const [inserted] = await tx
            .insert(seaServiceLogs)
            .values({
              seafarerId,
              vesselName,
              vesselTypeCode,
              imoOrVrNumber: item.imoOrVrNumber?.trim() || null,
              flagState: item.flagState?.trim() || null,
              dwt: item.dwt ?? null,
              grt: item.grt ?? null,
              engineKw: item.engineKw ?? null,
              mainEngineMake: item.mainEngineMake?.trim() || null,
              rankCode,
              companyName: item.companyName?.trim() || null,
              signOnDate,
              signOffDate,
              monthsServed: item.monthsServed,
              endorsementStatus: 'UNVERIFIED',
            })
            .returning({ id: seaServiceLogs.id });

          if (tempKey && inserted) {
            idMappings[tempKey] = inserted.id;
          } else if (item.id && isValidUuid(item.id) && inserted) {
            idMappings[item.id] = inserted.id;
          }
        }
      }

      // 4e. Saved Jobs (idempotent insert of valid existing jobs)
      if (input.savedJobIds && input.savedJobIds.length > 0) {
        const candidateIds = Array.from(
          new Set(input.savedJobIds.filter((id): id is string => isValidUuid(id))),
        );
        if (candidateIds.length > 0) {
          const existingJobs = await tx
            .select({ id: jobPosts.id })
            .from(jobPosts)
            .where(inArray(jobPosts.id, candidateIds));

          if (existingJobs.length > 0) {
            await tx
              .insert(seafarerSavedJobs)
              .values(
                existingJobs.map((j) => ({
                  seafarerId,
                  jobId: j.id,
                })),
              )
              .onConflictDoNothing();
          }
        }
      }

      // 4f. Sync aggregate fields onto seafarerProfiles & seafarerTalents
      await this.syncVerifiedCertCodes(tx, seafarerId);
      await this.recomputeTotalSeaMonths(tx, seafarerId);
    });

    await this.invalidateTalentsCache();

    const [certificates, seaServices, saved] = await Promise.all([
      this.listCertificates(seafarerId),
      this.listSeaServices(seafarerId),
      this.listSavedJobs(seafarerId),
    ]);

    return {
      idMappings,
      certificates,
      seaServices,
      savedJobIds: saved.savedJobIds,
      conflicts,
      syncedAt: new Date().toISOString(),
    };
  }

  // =========================================================================
  // 4.5. Backend CV Document Text & Backup Extraction
  // =========================================================================

  async extractCvDocument(input: ExtractCvDocumentInput): Promise<ExtractCvDocumentResponseDto> {
    const fileName = input.fileName.trim();
    const rawB64 = input.contentBase64.trim();
    const commaIdx = rawB64.startsWith('data:') ? rawB64.indexOf(',') : -1;
    const cleanB64 = (commaIdx >= 0 ? rawB64.slice(commaIdx + 1) : rawB64).replace(/\s+/g, '');

    if (!cleanB64 || !/^[A-Za-z0-9+/=_-]+$/.test(cleanB64)) {
      throw new BadRequestException('Dữ liệu tệp tải lên (Base64) không hợp lệ');
    }

    const buffer = Buffer.from(cleanB64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_CV_EXTRACT_BYTES) {
      throw new BadRequestException('Dung lượng tệp CV phải lớn hơn 0 và không vượt quá 10MB');
    }

    const dotIdx = fileName.lastIndexOf('.');
    const ext = dotIdx >= 0 ? fileName.slice(dotIdx).toLowerCase() : '';

    const hasPdfMagic =
      buffer.length >= 5 &&
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 &&
      buffer[4] === 0x2d; // %PDF-

    const hasZipMagic =
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04; // PK\x03\x04

    if (ext === '.pdf' || (!ext && hasPdfMagic)) {
      if (!hasPdfMagic) {
        throw new BadRequestException('Tệp PDF không hợp lệ (không đúng chữ ký %PDF-)');
      }

      try {
        const pdfParseFn =
          typeof pdfParseImport === 'function'
            ? pdfParseImport
            : (pdfParseImport as unknown as { default: typeof pdfParseImport }).default;
        const parsed = await pdfParseFn(buffer);
        const cleaned = cleanExtractedCvText(parsed?.text ?? '');
        return {
          fileName,
          format: 'PDF',
          extractedText: cleaned,
          charCount: cleaned.length,
          isImageScan: cleaned.length < 20,
          restoredCvDocument: null,
        };
      } catch (err) {
        if (err instanceof BadRequestException) throw err;
        throw new BadRequestException(
          'Không thể trích xuất nội dung PDF. Tệp có thể bị hỏng hoặc đặt mật khẩu.',
        );
      }
    }

    if (ext === '.docx') {
      if (!hasZipMagic) {
        throw new BadRequestException(
          'Tệp DOCX không hợp lệ (không đúng cấu trúc Office Open XML)',
        );
      }

      try {
        const extractRawText =
          typeof mammoth.extractRawText === 'function'
            ? mammoth.extractRawText
            : (mammoth as unknown as { default: typeof mammoth }).default.extractRawText;
        const result = await extractRawText({ buffer });
        const cleaned = cleanExtractedCvText(result?.value ?? '');
        return {
          fileName,
          format: 'DOCX',
          extractedText: cleaned,
          charCount: cleaned.length,
          isImageScan: false,
          restoredCvDocument: null,
        };
      } catch (err) {
        if (err instanceof BadRequestException) throw err;
        throw new BadRequestException('Không thể đọc nội dung tệp DOCX.');
      }
    }

    if (ext === '.json') {
      let parsed: unknown;
      try {
        parsed = JSON.parse(buffer.toString('utf8'));
      } catch {
        throw new BadRequestException('Tệp JSON không đúng cú pháp hợp lệ');
      }

      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const obj = parsed as Record<string, unknown>;
        const isCvObject =
          'cvTitle' in obj || 'experiences' in obj || 'layoutStyle' in obj || 'fullName' in obj;
        if (isCvObject) {
          const summary = buildCvJsonReadableSummary(obj);
          return {
            fileName,
            format: 'JSON',
            extractedText: summary,
            charCount: summary.length,
            isImageScan: false,
            restoredCvDocument: obj,
          };
        }
      }

      const fallbackText = cleanExtractedCvText(JSON.stringify(parsed, null, 2));
      return {
        fileName,
        format: 'JSON',
        extractedText: fallbackText,
        charCount: fallbackText.length,
        isImageScan: false,
        restoredCvDocument: null,
      };
    }

    if (ext === '.txt' || ext === '.md' || ext === '.html' || ext === '.htm' || ext === '.csv') {
      const sampleLen = Math.min(buffer.length, 4096);
      let nulCount = 0;
      for (let i = 0; i < sampleLen; i++) {
        if (buffer[i] === 0x00) nulCount++;
      }
      const hasUtf16Bom =
        buffer.length >= 2 &&
        ((buffer[0] === 0xff && buffer[1] === 0xfe) ||
          (buffer[0] === 0xfe && buffer[1] === 0xff));

      if ((!hasUtf16Bom && nulCount > 0 && nulCount / sampleLen > 0.02) || (!hasUtf16Bom && nulCount >= 4)) {
        throw new BadRequestException('Tệp văn bản chứa dữ liệu nhị phân không hợp lệ');
      }

      const rawText =
        hasUtf16Bom && buffer[0] === 0xff && buffer[1] === 0xfe
          ? buffer.slice(2).toString('utf16le')
          : buffer.toString('utf8');

      const textSource =
        ext === '.html' || ext === '.htm' ? stripHtmlToText(rawText) : rawText;
      const cleaned = cleanExtractedCvText(textSource);

      return {
        fileName,
        format: 'TEXT',
        extractedText: cleaned,
        charCount: cleaned.length,
        isImageScan: false,
        restoredCvDocument: null,
      };
    }

    throw new BadRequestException(
      'Định dạng tệp chưa được hỗ trợ. Vui lòng chọn PDF, DOCX, JSON hoặc TXT.',
    );
  }

  // =========================================================================
  // 5. Document Access Grants & Audit Logs
  // =========================================================================

  async getDocumentAccess(seafarerId: string): Promise<{
    grants: DocumentAccessGrantDto[];
    auditLogs: DocumentAuditLogDto[];
  }> {
    const [grantRows, logRows] = await Promise.all([
      this.db
        .select({
          id: documentAccessGrants.id,
          seafarerId: documentAccessGrants.seafarerId,
          companyId: documentAccessGrants.companyId,
          companyName: companies.name,
          applicationId: documentAccessGrants.applicationId,
          grantedVia: documentAccessGrants.grantedVia,
          expiresAt: documentAccessGrants.expiresAt,
          revokedAt: documentAccessGrants.revokedAt,
          createdAt: documentAccessGrants.createdAt,
        })
        .from(documentAccessGrants)
        .leftJoin(companies, eq(documentAccessGrants.companyId, companies.id))
        .where(eq(documentAccessGrants.seafarerId, seafarerId))
        .orderBy(desc(documentAccessGrants.createdAt)),
      this.db
        .select({
          id: documentAuditLogs.id,
          actorUserId: documentAuditLogs.actorUserId,
          actorName: users.fullName,
          actorRole: users.role,
          seafarerId: documentAuditLogs.seafarerId,
          privateFileKey: documentAuditLogs.privateFileKey,
          action: documentAuditLogs.action,
          ipAddress: documentAuditLogs.ipAddress,
          createdAt: documentAuditLogs.createdAt,
        })
        .from(documentAuditLogs)
        .leftJoin(users, eq(documentAuditLogs.actorUserId, users.id))
        .where(eq(documentAuditLogs.seafarerId, seafarerId))
        .orderBy(desc(documentAuditLogs.createdAt))
        .limit(100),
    ]);

    return {
      grants: grantRows.map((g) => ({
        id: g.id,
        seafarerId: g.seafarerId,
        companyId: g.companyId,
        companyName: g.companyName ?? null,
        applicationId: g.applicationId,
        grantedVia: g.grantedVia,
        expiresAt: g.expiresAt ? g.expiresAt.toISOString() : null,
        revokedAt: g.revokedAt ? g.revokedAt.toISOString() : null,
        createdAt: g.createdAt.toISOString(),
      })),
      auditLogs: logRows.map((l) => ({
        id: l.id,
        actorUserId: l.actorUserId,
        actorName: l.actorName ?? null,
        actorRole: l.actorRole ?? null,
        seafarerId: l.seafarerId,
        privateFileKey: l.privateFileKey,
        action: l.action,
        ipAddress: l.ipAddress,
        createdAt: l.createdAt.toISOString(),
      })),
    };
  }

  async revokeDocumentAccess(
    seafarerId: string,
    grantId: string,
  ): Promise<DocumentAccessGrantDto> {
    if (!isValidUuid(grantId)) {
      throw new NotFoundException('Không tìm thấy quyền truy cập tài liệu này');
    }

    const [existing] = await this.db
      .select()
      .from(documentAccessGrants)
      .where(eq(documentAccessGrants.id, grantId))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Không tìm thấy quyền truy cập tài liệu này');
    }
    if (existing.seafarerId !== seafarerId) {
      throw new ForbiddenException('Bạn không có quyền thu hồi giấy phép truy cập này');
    }

    const now = new Date();
    const updated = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(documentAccessGrants)
        .set({ revokedAt: existing.revokedAt ?? now })
        .where(eq(documentAccessGrants.id, grantId))
        .returning();

      if (existing.applicationId) {
        await tx
          .update(applications)
          .set({ sharePrivateDocs: false, updatedAt: now })
          .where(eq(applications.id, existing.applicationId));
      }

      return row!;
    });

    const [company] = await this.db
      .select({ name: companies.name })
      .from(companies)
      .where(eq(companies.id, updated.companyId))
      .limit(1);

    return {
      id: updated.id,
      seafarerId: updated.seafarerId,
      companyId: updated.companyId,
      companyName: company?.name ?? null,
      applicationId: updated.applicationId,
      grantedVia: updated.grantedVia,
      expiresAt: updated.expiresAt ? updated.expiresAt.toISOString() : null,
      revokedAt: updated.revokedAt ? updated.revokedAt.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  // =========================================================================
  // Internal Sync Helpers
  // =========================================================================

  async syncVerifiedCertCodes(tx: DrizzleDatabase, seafarerId: string): Promise<string[]> {
    const verifiedRows = await tx
      .select({ certTypeCode: seafarerCertificates.certTypeCode })
      .from(seafarerCertificates)
      .where(
        and(
          eq(seafarerCertificates.seafarerId, seafarerId),
          eq(seafarerCertificates.verifyStatus, 'VERIFIED'),
        ),
      );

    const verifiedCertCodes = Array.from(
      new Set(verifiedRows.map((r) => r.certTypeCode)),
    );

    await tx
      .update(seafarerTalents)
      .set({
        verifiedCertCodes,
        updatedAt: new Date(),
      })
      .where(eq(seafarerTalents.userId, seafarerId));

    return verifiedCertCodes;
  }

  async recomputeTotalSeaMonths(tx: DrizzleDatabase, seafarerId: string): Promise<number> {
    const logs = await tx
      .select({ monthsServed: seaServiceLogs.monthsServed })
      .from(seaServiceLogs)
      .where(eq(seaServiceLogs.seafarerId, seafarerId));

    const totalSeaMonths = logs.reduce(
      (sum, row) => sum + Math.max(0, Number(row.monthsServed ?? 0)),
      0,
    );
    const now = new Date();

    await tx
      .update(seafarerProfiles)
      .set({ totalSeaMonths, updatedAt: now })
      .where(eq(seafarerProfiles.userId, seafarerId));

    await tx
      .update(seafarerTalents)
      .set({ totalSeaMonths, updatedAt: now })
      .where(eq(seafarerTalents.userId, seafarerId));

    return totalSeaMonths;
  }

  private async ensureSeafarerProfileExists(
    tx: DrizzleDatabase,
    seafarerId: string,
  ): Promise<void> {
    await tx
      .insert(seafarerProfiles)
      .values({
        userId: seafarerId,
        currentRankCode: 'ABLE_SEAMAN',
        isAvailable: true,
        preferredRoute: 'BOTH',
        expectedCurrency: 'VND',
      })
      .onConflictDoNothing();
  }

  private async invalidateTalentsCache(): Promise<void> {
    try {
      await this.cache?.incr('talents:v');
    } catch {
      // Cache invalidation is best-effort
    }
  }

  private mapCertificateRow(
    row: typeof seafarerCertificates.$inferSelect,
  ): SeafarerCertificateDto {
    return {
      id: row.id,
      certTypeCode: row.certTypeCode,
      certNumber: row.certNumber,
      issuingAuthority: row.issuingAuthority ?? null,
      issueDate: row.issueDate ? String(row.issueDate).slice(0, 10) : null,
      expiryDate: row.expiryDate ? String(row.expiryDate).slice(0, 10) : null,
      privateFileKey: row.privateFileKey ?? null,
      verifyStatus: row.verifyStatus,
      rejectionReason: row.rejectionReason ?? null,
      version: row.version,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapSeaServiceRow(row: {
    id: string;
    seafarerId: string;
    vesselName: string;
    vesselTypeCode: string;
    imoOrVrNumber: string | null;
    flagState: string | null;
    dwt: number | null;
    grt: number | null;
    engineKw: number | null;
    mainEngineMake: string | null;
    rankCode: string;
    companyName: string | null;
    signOnDate: string;
    signOffDate: string | null;
    monthsServed: number;
    endorsementStatus: string;
    endorsedByCompanyId: string | null;
    endorsedByCompanyName: string | null;
    endorsedAt: Date | null;
    applicationId: string | null;
    version: number;
    createdAt: Date;
    updatedAt: Date;
  }): SeaServiceLogDto {
    return {
      id: row.id,
      seafarerId: row.seafarerId,
      vesselName: row.vesselName,
      vesselTypeCode: row.vesselTypeCode,
      imoOrVrNumber: row.imoOrVrNumber ?? null,
      flagState: row.flagState ?? null,
      dwt: row.dwt ?? null,
      grt: row.grt ?? null,
      engineKw: row.engineKw ?? null,
      mainEngineMake: row.mainEngineMake ?? null,
      rankCode: row.rankCode,
      companyName: row.companyName ?? null,
      signOnDate: String(row.signOnDate).slice(0, 10),
      signOffDate: row.signOffDate ? String(row.signOffDate).slice(0, 10) : null,
      monthsServed: row.monthsServed,
      endorsementStatus: row.endorsementStatus as SeaServiceLogDto['endorsementStatus'],
      endorsedByCompanyId: row.endorsedByCompanyId ?? null,
      endorsedByCompanyName: row.endorsedByCompanyName ?? null,
      endorsedAt: row.endorsedAt ? row.endorsedAt.toISOString() : null,
      applicationId: row.applicationId ?? null,
      version: row.version,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
