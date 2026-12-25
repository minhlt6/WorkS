import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  PresignUploadInput,
  PresignUploadResponseDto,
  PresignViewInput,
  PresignViewResponseDto,
  VerifyStorageObjectInput,
  VerifyStorageObjectResponseDto,
} from '@crewlink/shared-types';
import { and, eq, gt, inArray, isNull, or } from 'drizzle-orm';
import type { JwtUserPayload } from '../common/decorators/current-user.decorator';
import { DRIZZLE_DB, DrizzleDatabase } from '../database/database.module';
import {
  chatThreads,
  companyMembers,
  documentAccessGrants,
  documentAuditLogs,
  seafarerCertificates,
} from '../database/schema';

export const STORAGE_S3_CLIENT = Symbol('STORAGE_S3_CLIENT');
export const STORAGE_PRESIGN_S3_CLIENT = Symbol('STORAGE_PRESIGN_S3_CLIENT');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB

const EXTENSION_TO_MIME: Record<string, 'application/pdf' | 'image/jpeg' | 'image/png'> = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

function isValidUuid(value: string | undefined | null): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

function getFileExtension(nameOrKey: string): string {
  const lower = nameOrKey.trim().toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx < 0) return '';
  return lower.slice(dotIdx);
}

function detectMimeFromMagicBytes(
  bytes: Uint8Array,
): 'application/pdf' | 'image/jpeg' | 'image/png' | null {
  // %PDF- (25 50 44 46 2D)
  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return 'application/pdf';
  }
  // JPEG (FF D8 FF)
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG (89 50 4E 47)
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  return null;
}

async function readBodyBytes(body: unknown): Promise<Uint8Array> {
  if (!body) return new Uint8Array(0);
  if (body instanceof Uint8Array) return body;
  if (Buffer.isBuffer(body)) return new Uint8Array(body);

  const maybeStream = body as {
    transformToByteArray?: () => Promise<Uint8Array>;
    [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array | Buffer | string>;
  };

  if (typeof maybeStream.transformToByteArray === 'function') {
    return maybeStream.transformToByteArray();
  }

  if (typeof maybeStream[Symbol.asyncIterator] === 'function') {
    const chunks: Buffer[] = [];
    for await (const chunk of maybeStream as AsyncIterable<Uint8Array | Buffer | string>) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return new Uint8Array(Buffer.concat(chunks));
  }

  return new Uint8Array(0);
}

@Injectable()
export class StorageService {
  private readonly s3: S3Client;
  private readonly presignS3: S3Client;
  private readonly privateBucket: string;
  private readonly publicBucket: string;
  private readonly presignedTtl: number;
  private readonly publicBaseUrl: string;
  private readonly hasInjectedS3Client: boolean;

  constructor(
    private readonly config: ConfigService,
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDatabase,
    @Optional() @Inject(STORAGE_S3_CLIENT) injectedS3Client?: S3Client,
    @Optional() @Inject(STORAGE_PRESIGN_S3_CLIENT) injectedPresignClient?: S3Client,
  ) {
    this.privateBucket =
      this.config.get<string>('S3_PRIVATE_BUCKET') ?? 'crewlink-private-vault';
    this.publicBucket =
      this.config.get<string>('S3_PUBLIC_BUCKET') ?? 'crewlink-public-media';
    this.presignedTtl = Number(this.config.get<string>('S3_PRESIGNED_TTL_SECONDS') ?? 600);

    const endpoint = this.config.get<string>('S3_ENDPOINT') ?? 'http://127.0.0.1:9000';
    const publicEndpoint =
      (
        this.config.get<string>('S3_PUBLIC_ENDPOINT') ??
        process.env.S3_PUBLIC_ENDPOINT ??
        ''
      ).trim() || endpoint;
    const rawPublicBase =
      this.config.get<string>('S3_PUBLIC_BASE_URL') ??
      `${publicEndpoint.replace(/\/+$/, '')}/${this.publicBucket}`;
    this.publicBaseUrl = rawPublicBase.replace(/\/+$/, '');

    const region = this.config.get<string>('S3_REGION') ?? 'auto';
    const credentials = {
      accessKeyId: this.config.get<string>('S3_ACCESS_KEY') ?? 'minioadmin',
      secretAccessKey: this.config.get<string>('S3_SECRET_KEY') ?? 'minioadmin123',
    };

    this.hasInjectedS3Client = Boolean(injectedS3Client);
    this.s3 =
      injectedS3Client ??
      new S3Client({
        region,
        endpoint,
        forcePathStyle: true,
        credentials,
      });

    if (injectedPresignClient) {
      this.presignS3 = injectedPresignClient;
    } else if (injectedS3Client) {
      this.presignS3 = injectedS3Client;
    } else if (publicEndpoint === endpoint) {
      this.presignS3 = this.s3;
    } else {
      this.presignS3 = new S3Client({
        region,
        endpoint: publicEndpoint,
        forcePathStyle: true,
        credentials,
      });
    }
  }

  getS3Client(): S3Client {
    return this.s3;
  }

  getPublicBucketName(): string {
    return this.publicBucket;
  }

  private isS3Disabled(): boolean {
    if (this.hasInjectedS3Client) {
      return false;
    }
    const val = this.config.get<string>('S3_DISABLED') ?? process.env.S3_DISABLED ?? '';
    return val.toLowerCase() === 'true';
  }

  async presignUpload(
    actor: JwtUserPayload,
    input: PresignUploadInput,
  ): Promise<PresignUploadResponseDto & { bucket: string }> {
    const safeName = this.sanitizeUploadFileName(input.fileName);
    const ext = getFileExtension(input.fileName);
    const expectedMimeFromExt = EXTENSION_TO_MIME[ext];
    if (!expectedMimeFromExt) {
      throw new BadRequestException(
        'Định dạng tệp không hợp lệ. Chỉ chấp nhận PDF, JPG hoặc PNG.',
      );
    }
    if (expectedMimeFromExt !== input.contentType) {
      throw new BadRequestException(
        'Phần mở rộng tệp không khớp với loại nội dung (Content-Type)',
      );
    }

    const timestamp = Date.now();
    let bucket = this.privateBucket;
    let fileKey = '';
    let publicUrl: string | null = null;

    if (input.folder === 'certificates') {
      if (actor.role !== 'SEAFARER') {
        throw new ForbiddenException('Chỉ thuyền viên mới được tải lên chứng chỉ cá nhân');
      }
      fileKey = `certificates/${actor.sub}/${timestamp}_${safeName}`;
    } else if (input.folder === 'company-kyc') {
      if (actor.role !== 'EMPLOYER') {
        throw new ForbiddenException('Chỉ nhà tuyển dụng mới được tải lên hồ sơ KYC công ty');
      }
      const companyId = await this.resolveEmployerCompanyIdForWrite(actor.sub);
      fileKey = `company-kyc/${companyId}/${timestamp}_${safeName}`;
    } else if (input.folder === 'company-logos') {
      if (actor.role !== 'EMPLOYER' && actor.role !== 'ADMIN') {
        throw new ForbiddenException('Bạn không có quyền tải lên logo doanh nghiệp');
      }
      let companyScope = actor.sub;
      if (actor.role === 'EMPLOYER') {
        companyScope = await this.resolveEmployerCompanyIdForWrite(actor.sub);
      } else {
        const [membership] = await this.db
          .select({ companyId: companyMembers.companyId })
          .from(companyMembers)
          .where(eq(companyMembers.userId, actor.sub))
          .limit(1);
        if (membership) {
          companyScope = membership.companyId;
        }
      }
      bucket = this.publicBucket;
      fileKey = `company-logos/${companyScope}/${timestamp}_${safeName}`;
      publicUrl = `${this.publicBaseUrl}/${fileKey}`;
    } else if (input.folder === 'chat-attachments') {
      if (!input.threadId) {
        throw new BadRequestException('Thiếu threadId cho tệp đính kèm hội thoại');
      }
      await this.assertThreadParticipant(actor, input.threadId);
      fileKey = `chat-attachments/${input.threadId}/${timestamp}_${safeName}`;
    } else {
      throw new BadRequestException('Thư mục lưu trữ không hợp lệ');
    }

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: fileKey,
      ContentType: input.contentType,
    });

    const uploadUrl = await getSignedUrl(this.presignS3, command, {
      expiresIn: this.presignedTtl,
    });

    return {
      uploadUrl,
      fileKey,
      publicUrl,
      bucket,
      expiresInSeconds: this.presignedTtl,
    };
  }

  async verifyObject(
    actor: JwtUserPayload,
    input: VerifyStorageObjectInput,
  ): Promise<VerifyStorageObjectResponseDto> {
    let expectedPrefix = '';
    let bucket = this.privateBucket;

    if (input.expectedFolder === 'certificates') {
      if (actor.role !== 'SEAFARER') {
        throw new ForbiddenException('Chỉ thuyền viên mới có quyền xác thực tệp chứng chỉ');
      }
      expectedPrefix = `certificates/${actor.sub}/`;
    } else if (input.expectedFolder === 'company-kyc') {
      if (actor.role !== 'EMPLOYER') {
        throw new ForbiddenException('Chỉ nhà tuyển dụng mới có quyền xác thực hồ sơ KYC');
      }
      const companyId = await this.resolveEmployerCompanyIdForWrite(actor.sub);
      expectedPrefix = `company-kyc/${companyId}/`;
    } else if (input.expectedFolder === 'company-logos') {
      if (actor.role !== 'EMPLOYER' && actor.role !== 'ADMIN') {
        throw new ForbiddenException('Bạn không có quyền xác thực logo doanh nghiệp');
      }
      let companyScope = actor.sub;
      if (actor.role === 'EMPLOYER') {
        companyScope = await this.resolveEmployerCompanyIdForWrite(actor.sub);
      } else {
        const [membership] = await this.db
          .select({ companyId: companyMembers.companyId })
          .from(companyMembers)
          .where(eq(companyMembers.userId, actor.sub))
          .limit(1);
        if (membership) {
          companyScope = membership.companyId;
        }
      }
      expectedPrefix = `company-logos/${companyScope}/`;
      bucket = this.publicBucket;
    } else if (input.expectedFolder === 'chat-attachments') {
      if (!input.threadId) {
        throw new BadRequestException('Thiếu threadId để xác thực tệp đính kèm');
      }
      await this.assertThreadParticipant(actor, input.threadId);
      expectedPrefix = `chat-attachments/${input.threadId}/`;
    }

    return this.verifyStoredObject(input.fileKey, expectedPrefix, { bucket });
  }

  /**
   * Validates prefix ownership strictly and (when S3 is enabled) reads HeadObject + magic bytes.
   * Deletes invalid/spoofed objects from S3 and throws BadRequestException (400).
   */
  async verifyStoredObject(
    key: string,
    expectedPrefix: string,
    options?: { bucket?: string },
  ): Promise<VerifyStorageObjectResponseDto> {
    if (
      !key ||
      !expectedPrefix ||
      key.includes('..') ||
      key.startsWith('/') ||
      !key.startsWith(expectedPrefix)
    ) {
      throw new ForbiddenException('Đường dẫn tệp không thuộc quyền sở hữu hợp lệ');
    }

    const ext = getFileExtension(key);
    const expectedMime = EXTENSION_TO_MIME[ext];
    if (!expectedMime) {
      throw new BadRequestException(
        'Phần mở rộng tệp không hợp lệ. Chỉ chấp nhận PDF, JPG hoặc PNG.',
      );
    }

    if (this.isS3Disabled()) {
      return {
        verified: true,
        fileKey: key,
        contentType: expectedMime,
        sizeBytes: 0,
      };
    }

    const bucket = options?.bucket ?? this.privateBucket;

    let contentLength = 0;
    let headContentType: string | null = null;
    try {
      const head = await this.s3.send(
        new HeadObjectCommand({
          Bucket: bucket,
          Key: key,
        }),
      );
      contentLength = Number(head.ContentLength ?? 0);
      headContentType = head.ContentType ?? null;
    } catch {
      throw new BadRequestException('Không tìm thấy tệp đã tải lên trên kho lưu trữ');
    }

    if (!Number.isFinite(contentLength) || contentLength <= 0 || contentLength > MAX_UPLOAD_BYTES) {
      await this.safeDeleteObject(bucket, key);
      throw new BadRequestException('Dung lượng tệp vượt quá 10MB hoặc tệp rỗng');
    }

    let bytes: Uint8Array;
    try {
      const obj = await this.s3.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: key,
          Range: 'bytes=0-15',
        }),
      );
      bytes = await readBodyBytes(obj.Body);
    } catch {
      throw new BadRequestException('Không thể đọc dữ liệu kiểm tra tệp từ kho lưu trữ');
    }

    const detectedMime = detectMimeFromMagicBytes(bytes);
    if (!detectedMime || detectedMime !== expectedMime) {
      await this.safeDeleteObject(bucket, key);
      throw new BadRequestException(
        'Nội dung tệp (magic bytes) không khớp với định dạng PDF/JPG/PNG khai báo',
      );
    }

    if (headContentType && headContentType !== detectedMime) {
      const normalizedHead = headContentType.split(';')[0]?.trim().toLowerCase();
      if (
        normalizedHead &&
        normalizedHead !== 'application/octet-stream' &&
        normalizedHead !== detectedMime
      ) {
        await this.safeDeleteObject(bucket, key);
        throw new BadRequestException('Content-Type của tệp không khớp với nội dung thực tế');
      }
    }

    return {
      verified: true,
      fileKey: key,
      contentType: detectedMime,
      sizeBytes: contentLength,
    };
  }

  async presignView(
    actor: JwtUserPayload,
    input: PresignViewInput,
    ipAddress?: string,
  ): Promise<PresignViewResponseDto> {
    const key = input.privateFileKey.trim();
    if (!key || key.includes('..') || key.startsWith('/')) {
      throw new ForbiddenException('Khóa tài liệu không hợp lệ');
    }

    const segments = key.split('/');
    const folder = segments[0];
    const ownerSegment = segments[1];

    if (!folder || !ownerSegment || segments.length < 3 || !isValidUuid(ownerSegment)) {
      throw new ForbiddenException('Đường dẫn tài liệu riêng tư không hợp lệ');
    }

    let auditSeafarerId: string | null = null;

    if (folder === 'certificates') {
      if (input.seafarerUserId && input.seafarerUserId !== ownerSegment) {
        throw new ForbiddenException('Đường dẫn chứng chỉ không khớp với chủ sở hữu');
      }

      const [certRow] = await this.db
        .select({ id: seafarerCertificates.id })
        .from(seafarerCertificates)
        .where(
          and(
            eq(seafarerCertificates.seafarerId, ownerSegment),
            eq(seafarerCertificates.privateFileKey, key),
          ),
        )
        .limit(1);

      if (!certRow) {
        throw new ForbiddenException('Không tìm thấy chứng chỉ hợp lệ cho tài liệu này');
      }

      const authorized = await this.canAccessSeafarerCertificate(actor, ownerSegment);
      if (!authorized) {
        throw new ForbiddenException(
          'Bạn chưa được thuyền viên cấp quyền xem bản gốc chứng chỉ/giấy tờ này',
        );
      }

      auditSeafarerId = ownerSegment;
    } else if (folder === 'company-kyc') {
      if (input.companyId && input.companyId !== ownerSegment) {
        throw new ForbiddenException('Đường dẫn tài liệu KYC không khớp với doanh nghiệp');
      }

      if (actor.role !== 'ADMIN') {
        const [membership] = await this.db
          .select({ id: companyMembers.id })
          .from(companyMembers)
          .where(
            and(
              eq(companyMembers.companyId, ownerSegment),
              eq(companyMembers.userId, actor.sub),
            ),
          )
          .limit(1);

        if (!membership) {
          throw new ForbiddenException('Bạn không có quyền xem hồ sơ KYC của doanh nghiệp này');
        }
      }
    } else if (folder === 'chat-attachments') {
      if (input.threadId && input.threadId !== ownerSegment) {
        throw new ForbiddenException('Đường dẫn tệp đính kèm không khớp với hội thoại');
      }

      const thread = await this.assertThreadParticipant(actor, ownerSegment);
      auditSeafarerId = thread.seafarerUserId;
    } else {
      throw new ForbiddenException('Không có quyền truy cập thư mục tài liệu này');
    }

    await this.db.insert(documentAuditLogs).values({
      actorUserId: actor.sub,
      seafarerId: auditSeafarerId,
      privateFileKey: key,
      action: 'VIEW_PRIVATE_DOCUMENT',
      ipAddress: ipAddress ?? null,
    });

    const command = new GetObjectCommand({
      Bucket: this.privateBucket,
      Key: key,
    });

    const viewUrl = await getSignedUrl(this.presignS3, command, {
      expiresIn: this.presignedTtl,
    });

    return {
      viewUrl,
      expiresInSeconds: this.presignedTtl,
    };
  }

  /**
   * Backward-compatible helper retained for existing callers.
   */
  async createPrivateUploadUrl(params: {
    ownerUserId: string;
    folder: 'certificates' | 'company-kyc';
    fileName: string;
    contentType: string;
  }): Promise<{ fileKey: string; uploadUrl: string; expiresInSeconds: number }> {
    const safeName = this.sanitizeUploadFileName(params.fileName);
    const fileKey = `${params.folder}/${params.ownerUserId}/${Date.now()}_${safeName}`;

    const command = new PutObjectCommand({
      Bucket: this.privateBucket,
      Key: fileKey,
      ContentType: params.contentType,
    });

    const uploadUrl = await getSignedUrl(this.presignS3, command, {
      expiresIn: this.presignedTtl,
    });

    return {
      fileKey,
      uploadUrl,
      expiresInSeconds: this.presignedTtl,
    };
  }

  /**
   * Backward-compatible helper delegating to strict presignView binding.
   */
  async createAuthorizedPrivateViewUrl(params: {
    actor: JwtUserPayload;
    seafarerUserId: string;
    privateFileKey: string;
    ipAddress?: string;
  }): Promise<{ viewUrl: string; expiresInSeconds: number }> {
    return this.presignView(
      params.actor,
      {
        privateFileKey: params.privateFileKey,
        seafarerUserId: params.seafarerUserId,
      },
      params.ipAddress,
    );
  }

  private sanitizeUploadFileName(fileName: string): string {
    const trimmed = fileName?.trim() ?? '';
    if (!trimmed || trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) {
      throw new BadRequestException(
        'Tên tệp không hợp lệ (không được chứa ký tự đường dẫn .., /, \\)',
      );
    }
    return trimmed.replace(/\.\.+/g, '_').replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  private async canAccessSeafarerCertificate(
    actor: JwtUserPayload,
    seafarerUserId: string,
  ): Promise<boolean> {
    if (actor.role === 'ADMIN' || actor.sub === seafarerUserId) {
      return true;
    }

    if (actor.role !== 'EMPLOYER') {
      return false;
    }

    const memberships = await this.db
      .select({ companyId: companyMembers.companyId })
      .from(companyMembers)
      .where(eq(companyMembers.userId, actor.sub));

    const companyIds = memberships.map((m) => m.companyId);
    if (companyIds.length === 0) {
      return false;
    }

    const now = new Date();
    const [grant] = await this.db
      .select({ id: documentAccessGrants.id })
      .from(documentAccessGrants)
      .where(
        and(
          eq(documentAccessGrants.seafarerId, seafarerUserId),
          inArray(documentAccessGrants.companyId, companyIds),
          isNull(documentAccessGrants.revokedAt),
          or(
            isNull(documentAccessGrants.expiresAt),
            gt(documentAccessGrants.expiresAt, now),
          ),
        ),
      )
      .limit(1);

    return Boolean(grant);
  }

  private async resolveEmployerCompanyIdForWrite(userId: string): Promise<string> {
    const memberships = await this.db
      .select({
        companyId: companyMembers.companyId,
        memberRole: companyMembers.memberRole,
      })
      .from(companyMembers)
      .where(eq(companyMembers.userId, userId));

    const writable = memberships.find(
      (m) => m.memberRole === 'OWNER' || m.memberRole === 'RECRUITER',
    );
    if (!writable) {
      throw new ForbiddenException(
        'Bạn cần quyền OWNER hoặc RECRUITER của doanh nghiệp để thực hiện thao tác này',
      );
    }
    return writable.companyId;
  }

  private async assertThreadParticipant(
    actor: JwtUserPayload,
    threadId: string,
  ): Promise<{ id: string; companyId: string; seafarerUserId: string }> {
    if (!isValidUuid(threadId)) {
      throw new ForbiddenException('Mã hội thoại không hợp lệ');
    }

    const [thread] = await this.db
      .select({
        id: chatThreads.id,
        companyId: chatThreads.companyId,
        seafarerUserId: chatThreads.seafarerUserId,
      })
      .from(chatThreads)
      .where(eq(chatThreads.id, threadId))
      .limit(1);

    if (!thread) {
      throw new NotFoundException('Không tìm thấy cuộc hội thoại này');
    }

    if (actor.role === 'ADMIN' || thread.seafarerUserId === actor.sub) {
      return thread;
    }

    if (actor.role === 'EMPLOYER') {
      const [membership] = await this.db
        .select({ id: companyMembers.id })
        .from(companyMembers)
        .where(
          and(
            eq(companyMembers.companyId, thread.companyId),
            eq(companyMembers.userId, actor.sub),
          ),
        )
        .limit(1);

      if (membership) {
        return thread;
      }
    }

    throw new ForbiddenException('Bạn không phải thành viên của cuộc hội thoại này');
  }

  private async safeDeleteObject(bucket: string, key: string): Promise<void> {
    try {
      await this.s3.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: key,
        }),
      );
    } catch {
      // Best-effort cleanup of rejected object
    }
  }
}
