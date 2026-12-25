import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { and, desc, eq, gt, isNull, lt, ne, or, sql } from 'drizzle-orm';
import type {
  AuthSessionResponse,
  AuthUserDto,
  ChangePasswordInput,
  LoginInput,
  RefreshTokenInput,
  RegisterInput,
  RequestOtpInput,
  ResetPasswordInput,
  VerifyOtpInput,
} from '@crewlink/shared-types';
import type { JwtUserPayload } from '../common/decorators/current-user.decorator';
import { DRIZZLE_DB, DrizzleDatabase } from '../database/database.module';
import {
  companies,
  companyMembers,
  otpCodes,
  passwordResetTokens,
  quotaLedgers,
  refreshTokens,
  seafarerProfiles,
  users,
} from '../database/schema';
import { IOtpDeliveryProvider, OTP_DELIVERY_PROVIDER } from './otp.provider';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class AuthService {
  private readonly accessExpiresSeconds = 15 * 60;
  private readonly refreshExpiresDays = 30;
  private readonly otpMaxAttempts = 5;
  private readonly resetTokenTtlMinutes = 15;

  constructor(
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDatabase,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @Inject(OTP_DELIVERY_PROVIDER) private readonly otpProvider: IOtpDeliveryProvider,
  ) {}

  async register(input: RegisterInput): Promise<AuthSessionResponse> {
    if ((input.role as string) === 'ADMIN') {
      throw new ForbiddenException('Không được phép đăng ký tài khoản Quản trị viên');
    }

    const normalizedPhone = input.phone ? input.phone.trim() : null;

    const existing = await this.db
      .select({ id: users.id })
      .from(users)
      .where(
        normalizedPhone
          ? or(eq(users.email, input.email), eq(users.phone, normalizedPhone))
          : eq(users.email, input.email),
      )
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictException('Email hoặc Số điện thoại này đã được đăng ký');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);

    const createdUser = await this.db.transaction(async (tx) => {
      const [newUser] = await tx
        .insert(users)
        .values({
          fullName: input.fullName,
          email: input.email,
          phone: normalizedPhone,
          passwordHash,
          role: input.role,
          status: 'ACTIVE',
        })
        .returning();

      if (input.role === 'SEAFARER') {
        await tx.insert(seafarerProfiles).values({
          userId: newUser.id,
          currentRankCode: 'ABLE_SEAMAN',
          isAvailable: true,
          preferredRoute: 'BOTH',
          expectedCurrency: 'VND',
        });
      } else if (input.role === 'EMPLOYER') {
        const companyName = input.companyName ?? `Đội tàu ${input.fullName}`;
        const shortCode = companyName
          .trim()
          .split(/\s+/)
          .slice(0, 3)
          .map((w) => w[0]?.toUpperCase() ?? 'C')
          .join('');
        const maskedPhone = normalizedPhone
          ? `${normalizedPhone.slice(0, 4)} ••• ${normalizedPhone.slice(-3)}`
          : 'Đang cập nhật';

        const [company] = await tx
          .insert(companies)
          .values({
            name: companyName,
            shortCode: shortCode || 'CRW',
            companyType: input.companyType ?? 'SHIPOWNER',
            locationVi: 'Hải Phòng / TP.HCM',
            rating: 4.7,
            contactEmail: input.email,
            contactPhone: normalizedPhone,
            contactPhoneMasked: maskedPhone,
            verifyStatus: 'PENDING',
          })
          .returning();

        await tx.insert(companyMembers).values({
          companyId: company.id,
          userId: newUser.id,
          memberRole: 'OWNER',
        });

        await tx.insert(quotaLedgers).values({
          companyId: company.id,
          planCode: 'FREE_COMMUNITY_V1',
          activeJobPostQuota: 50,
          cvUnlockCredits: 100,
          urgentPostCredits: 10,
        });
      }

      return newUser;
    });

    return this.issueSessionTokens(createdUser, 'Mobile Register');
  }

  async login(input: LoginInput): Promise<AuthSessionResponse> {
    const identifier = input.identifier.trim().toLowerCase();
    const [user] = await this.db
      .select()
      .from(users)
      .where(
        and(
          or(eq(users.email, identifier), eq(users.phone, input.identifier.trim())),
          isNull(users.deletedAt),
        ),
      )
      .limit(1);

    if (!user) {
      throw new UnauthorizedException('Thông tin đăng nhập hoặc mật khẩu không chính xác');
    }

    if (user.status === 'SUSPENDED' || user.status === 'DELETED') {
      throw new UnauthorizedException('Tài khoản này đã bị khóa hoặc đã ngừng hoạt động');
    }

    const validPassword = await bcrypt.compare(input.password, user.passwordHash);
    if (!validPassword) {
      throw new UnauthorizedException('Thông tin đăng nhập hoặc mật khẩu không chính xác');
    }

    return this.issueSessionTokens(user, input.deviceName);
  }

  async refresh(input: RefreshTokenInput): Promise<AuthSessionResponse> {
    const parts = input.refreshToken.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new UnauthorizedException('Refresh token không đúng định dạng');
    }

    const [tokenId, rawSecret] = parts;
    if (!UUID_REGEX.test(tokenId)) {
      throw new UnauthorizedException('Refresh token không hợp lệ.');
    }

    const now = new Date();
    const tokenHash = this.hashSecret(rawSecret);

    const [revoked] = await this.db
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(
        and(
          eq(refreshTokens.id, tokenId),
          eq(refreshTokens.tokenHash, tokenHash),
          isNull(refreshTokens.revokedAt),
          gt(refreshTokens.expiresAt, now),
        ),
      )
      .returning();

    if (!revoked || !this.verifySecret(rawSecret, revoked.tokenHash)) {
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn hoặc refresh token không hợp lệ');
    }

    const [user] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, revoked.userId), isNull(users.deletedAt)))
      .limit(1);

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Tài khoản không còn hoạt động');
    }

    return this.issueSessionTokens(user, revoked.deviceName ?? undefined);
  }

  async requestOtp(
    input: RequestOtpInput,
    actor?: JwtUserPayload,
  ): Promise<{ sent: true; expiresInMinutes: number }> {
    const { email, phone } = this.resolveOtpTarget(input);

    let channel: 'EMAIL' | 'SMS' | 'ZALO_ZNS';
    let storedEmail: string | null = null;
    let storedPhone: string | null = null;

    if (input.purpose === 'VERIFY_PHONE') {
      if (input.channel === 'EMAIL') {
        throw new BadRequestException('Xác minh số điện thoại không hỗ trợ kênh EMAIL');
      }
      channel = input.channel ?? 'SMS';
      if (!phone) {
        throw new BadRequestException('Vui lòng cung cấp số điện thoại cần xác minh');
      }

      if (actor) {
        const [actorUser] = await this.db
          .select({ id: users.id, email: users.email, status: users.status })
          .from(users)
          .where(and(eq(users.id, actor.sub), isNull(users.deletedAt)))
          .limit(1);

        if (!actorUser || actorUser.status !== 'ACTIVE') {
          throw new UnauthorizedException('Tài khoản không còn hoạt động');
        }
        if (email && actorUser.email !== email) {
          throw new BadRequestException('Email không khớp với tài khoản đang đăng nhập');
        }

        const [conflictUser] = await this.db
          .select({ id: users.id })
          .from(users)
          .where(
            and(
              eq(users.phone, phone),
              ne(users.id, actor.sub),
              isNull(users.deletedAt),
            ),
          )
          .limit(1);

        if (conflictUser) {
          throw new ConflictException('Số điện thoại này đã được liên kết với tài khoản khác');
        }
      } else {
        const [phoneUser] = await this.db
          .select({ id: users.id, email: users.email })
          .from(users)
          .where(and(eq(users.phone, phone), isNull(users.deletedAt)))
          .limit(1);

        if (!phoneUser) {
          throw new BadRequestException(
            'Không tìm thấy tài khoản gắn với số điện thoại này',
          );
        }
        if (email && phoneUser.email !== email) {
          throw new BadRequestException('Email và số điện thoại không thuộc cùng một tài khoản');
        }
      }

      storedPhone = phone;
    } else if (input.purpose === 'VERIFY_EMAIL') {
      if (input.channel === 'SMS' || input.channel === 'ZALO_ZNS') {
        throw new BadRequestException('Xác minh email chỉ hỗ trợ kênh EMAIL');
      }
      channel = 'EMAIL';
      if (!email) {
        throw new BadRequestException('Vui lòng cung cấp địa chỉ email hợp lệ');
      }

      if (actor) {
        const [actorUser] = await this.db
          .select({ id: users.id, email: users.email, status: users.status })
          .from(users)
          .where(and(eq(users.id, actor.sub), isNull(users.deletedAt)))
          .limit(1);
        if (!actorUser || actorUser.status !== 'ACTIVE') {
          throw new UnauthorizedException('Tài khoản không còn hoạt động');
        }
        if (actorUser.email !== email) {
          throw new BadRequestException('Email không khớp với tài khoản đang đăng nhập');
        }
      }

      if (phone) {
        const [emailUser] = await this.db
          .select({ id: users.id, phone: users.phone })
          .from(users)
          .where(and(eq(users.email, email), isNull(users.deletedAt)))
          .limit(1);
        if (!emailUser || emailUser.phone !== phone) {
          throw new BadRequestException('Email và số điện thoại không thuộc cùng một tài khoản');
        }
      }

      storedEmail = email;
    } else {
      // RESET_PASSWORD
      channel = input.channel ?? (phone && !email ? 'SMS' : 'EMAIL');
      if (channel === 'EMAIL') {
        if (!email) {
          throw new BadRequestException('Kênh EMAIL yêu cầu địa chỉ email hợp lệ');
        }
        if (phone) {
          const [emailUser] = await this.db
            .select({ id: users.id, phone: users.phone })
            .from(users)
            .where(and(eq(users.email, email), isNull(users.deletedAt)))
            .limit(1);
          if (!emailUser || emailUser.phone !== phone) {
            throw new BadRequestException(
              'Email và số điện thoại không thuộc cùng một tài khoản',
            );
          }
        }
        storedEmail = email;
      } else {
        if (!phone) {
          throw new BadRequestException(`Kênh ${channel} yêu cầu số điện thoại hợp lệ`);
        }
        if (email) {
          const [phoneUser] = await this.db
            .select({ id: users.id, email: users.email })
            .from(users)
            .where(and(eq(users.phone, phone), isNull(users.deletedAt)))
            .limit(1);
          if (!phoneUser || phoneUser.email !== email) {
            throw new BadRequestException(
              'Email và số điện thoại không thuộc cùng một tài khoản',
            );
          }
        }
        storedPhone = phone;
      }
    }

    const code = String(randomInt(100000, 999999));
    const codeHash = await bcrypt.hash(code, 8);
    const expiresInMinutes = 10;
    const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000);

    await this.db.insert(otpCodes).values({
      email: storedEmail,
      targetPhone: storedPhone,
      codeHash,
      purpose: input.purpose,
      channel,
      attempts: 0,
      maxAttempts: this.otpMaxAttempts,
      expiresAt,
    });

    await this.otpProvider.sendOtp({
      recipientEmail: storedEmail,
      recipientPhone: storedPhone,
      channel,
      code,
      purpose: input.purpose,
      expiresInMinutes,
    });

    return { sent: true, expiresInMinutes };
  }

  async verifyOtp(
    input: VerifyOtpInput,
    actor?: JwtUserPayload,
  ): Promise<{ verified: true; resetToken?: string }> {
    const { email, phone } = this.resolveOtpTarget(input);
    const now = new Date();

    let targetCondition;

    if (input.purpose === 'VERIFY_PHONE') {
      if (!phone) {
        throw new BadRequestException('Vui lòng cung cấp số điện thoại cần xác minh');
      }
      if (actor) {
        const [actorUser] = await this.db
          .select({ id: users.id, email: users.email, status: users.status })
          .from(users)
          .where(and(eq(users.id, actor.sub), isNull(users.deletedAt)))
          .limit(1);
        if (!actorUser || actorUser.status !== 'ACTIVE') {
          throw new UnauthorizedException('Tài khoản không còn hoạt động');
        }
        if (email && actorUser.email !== email) {
          throw new BadRequestException('Email không khớp với tài khoản đang đăng nhập');
        }
      } else {
        const [phoneUser] = await this.db
          .select({ id: users.id, email: users.email })
          .from(users)
          .where(and(eq(users.phone, phone), isNull(users.deletedAt)))
          .limit(1);
        if (!phoneUser || (email && phoneUser.email !== email)) {
          throw new BadRequestException('Email và số điện thoại không thuộc cùng một tài khoản');
        }
      }
      targetCondition = eq(otpCodes.targetPhone, phone);
    } else if (input.purpose === 'VERIFY_EMAIL') {
      if (!email) {
        throw new BadRequestException('Vui lòng cung cấp địa chỉ email hợp lệ');
      }
      if (phone) {
        const [emailUser] = await this.db
          .select({ id: users.id, phone: users.phone })
          .from(users)
          .where(and(eq(users.email, email), isNull(users.deletedAt)))
          .limit(1);
        if (!emailUser || emailUser.phone !== phone) {
          throw new BadRequestException('Email và số điện thoại không thuộc cùng một tài khoản');
        }
      }
      targetCondition = eq(otpCodes.email, email);
    } else {
      // RESET_PASSWORD
      if (email && phone) {
        const [emailUser] = await this.db
          .select({ id: users.id, phone: users.phone })
          .from(users)
          .where(and(eq(users.email, email), isNull(users.deletedAt)))
          .limit(1);
        if (!emailUser || emailUser.phone !== phone) {
          throw new BadRequestException('Email và số điện thoại không thuộc cùng một tài khoản');
        }
        targetCondition = or(eq(otpCodes.email, email), eq(otpCodes.targetPhone, phone));
      } else if (email) {
        targetCondition = eq(otpCodes.email, email);
      } else {
        targetCondition = eq(otpCodes.targetPhone, phone!);
      }
    }

    const [latestOtp] = await this.db
      .select()
      .from(otpCodes)
      .where(
        and(
          targetCondition,
          eq(otpCodes.purpose, input.purpose),
          isNull(otpCodes.consumedAt),
          gt(otpCodes.expiresAt, now),
          lt(otpCodes.attempts, otpCodes.maxAttempts),
        ),
      )
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    if (!latestOtp) {
      throw new BadRequestException('Mã OTP đã hết hạn, bị khóa hoặc không tồn tại');
    }

    const valid = await bcrypt.compare(input.code, latestOtp.codeHash);
    if (!valid) {
      const [updatedOtp] = await this.db
        .update(otpCodes)
        .set({
          attempts: sql`${otpCodes.attempts} + 1`,
          consumedAt: sql`CASE WHEN ${otpCodes.attempts} + 1 >= ${otpCodes.maxAttempts} THEN NOW() ELSE ${otpCodes.consumedAt} END`,
        })
        .where(
          and(
            eq(otpCodes.id, latestOtp.id),
            isNull(otpCodes.consumedAt),
            lt(otpCodes.attempts, otpCodes.maxAttempts),
          ),
        )
        .returning({
          attempts: otpCodes.attempts,
          maxAttempts: otpCodes.maxAttempts,
          consumedAt: otpCodes.consumedAt,
        });

      const isLocked =
        !updatedOtp ||
        Boolean(updatedOtp.consumedAt) ||
        updatedOtp.attempts >= updatedOtp.maxAttempts;

      throw new BadRequestException(
        isLocked
          ? 'Bạn đã nhập sai mã OTP quá 5 lần. Mã OTP đã bị khóa.'
          : 'Mã OTP không chính xác',
      );
    }

    const [consumedOtp] = await this.db
      .update(otpCodes)
      .set({ consumedAt: now })
      .where(
        and(
          eq(otpCodes.id, latestOtp.id),
          isNull(otpCodes.consumedAt),
          lt(otpCodes.attempts, otpCodes.maxAttempts),
          gt(otpCodes.expiresAt, now),
        ),
      )
      .returning();

    if (!consumedOtp) {
      throw new BadRequestException('Mã OTP đã hết hạn, bị khóa hoặc đã được sử dụng');
    }

    if (input.purpose === 'VERIFY_EMAIL') {
      if (!consumedOtp.email) {
        throw new BadRequestException('Mã OTP không chứa email hợp lệ');
      }
      await this.db
        .update(users)
        .set({ emailVerified: true, updatedAt: now })
        .where(and(eq(users.email, consumedOtp.email), isNull(users.deletedAt)));
      return { verified: true };
    }

    if (input.purpose === 'VERIFY_PHONE') {
      if (!consumedOtp.targetPhone) {
        throw new BadRequestException('Mã OTP không chứa số điện thoại hợp lệ');
      }
      const verifiedPhone = consumedOtp.targetPhone;

      if (actor) {
        const [conflictUser] = await this.db
          .select({ id: users.id })
          .from(users)
          .where(
            and(
              eq(users.phone, verifiedPhone),
              ne(users.id, actor.sub),
              isNull(users.deletedAt),
            ),
          )
          .limit(1);
        if (conflictUser) {
          throw new ConflictException('Số điện thoại này đã được liên kết với tài khoản khác');
        }
        await this.db
          .update(users)
          .set({ phone: verifiedPhone, phoneVerified: true, updatedAt: now })
          .where(and(eq(users.id, actor.sub), isNull(users.deletedAt)));
      } else {
        await this.db
          .update(users)
          .set({ phoneVerified: true, updatedAt: now })
          .where(and(eq(users.phone, verifiedPhone), isNull(users.deletedAt)));
      }
      return { verified: true };
    }

    if (input.purpose === 'RESET_PASSWORD') {
      // Strictly resolve single target from the verified OTP record (never or(email, phone))
      const strictUserCondition = consumedOtp.email
        ? eq(users.email, consumedOtp.email)
        : consumedOtp.targetPhone
          ? eq(users.phone, consumedOtp.targetPhone)
          : null;

      if (!strictUserCondition) {
        throw new BadRequestException('Mã OTP không chứa thông tin định danh hợp lệ');
      }

      const [user] = await this.db
        .select({ id: users.id, status: users.status })
        .from(users)
        .where(and(strictUserCondition, isNull(users.deletedAt)))
        .limit(1);

      if (!user || user.status !== 'ACTIVE') {
        throw new BadRequestException('Không tìm thấy tài khoản hợp lệ để đặt lại mật khẩu');
      }

      const resetToken = randomBytes(32).toString('hex');
      const tokenHash = this.hashSecret(resetToken);
      const expiresAt = new Date(
        Date.now() + this.resetTokenTtlMinutes * 60 * 1000,
      );

      await this.db.insert(passwordResetTokens).values({
        userId: user.id,
        tokenHash,
        expiresAt,
      });

      return { verified: true, resetToken };
    }

    return { verified: true };
  }

  async resetPassword(input: ResetPasswordInput): Promise<{ reset: true }> {
    const { email, phone } = this.resolveOtpTarget(input);

    let user: { id: string; status: string; phone: string | null } | undefined;
    if (email && phone) {
      const [found] = await this.db
        .select({ id: users.id, status: users.status, phone: users.phone })
        .from(users)
        .where(and(eq(users.email, email), isNull(users.deletedAt)))
        .limit(1);
      if (!found || found.phone !== phone) {
        throw new BadRequestException('Thông tin đặt lại mật khẩu không hợp lệ');
      }
      user = found;
    } else if (email) {
      const [found] = await this.db
        .select({ id: users.id, status: users.status, phone: users.phone })
        .from(users)
        .where(and(eq(users.email, email), isNull(users.deletedAt)))
        .limit(1);
      user = found;
    } else {
      const [found] = await this.db
        .select({ id: users.id, status: users.status, phone: users.phone })
        .from(users)
        .where(and(eq(users.phone, phone!), isNull(users.deletedAt)))
        .limit(1);
      user = found;
    }

    if (!user || user.status !== 'ACTIVE') {
      throw new BadRequestException('Thông tin đặt lại mật khẩu không hợp lệ');
    }

    const tokenHash = this.hashSecret(input.resetToken);
    const passwordHash = await bcrypt.hash(input.newPassword, 10);
    const now = new Date();

    await this.db.transaction(async (tx) => {
      const [consumed] = await tx
        .update(passwordResetTokens)
        .set({ consumedAt: now })
        .where(
          and(
            eq(passwordResetTokens.userId, user!.id),
            eq(passwordResetTokens.tokenHash, tokenHash),
            isNull(passwordResetTokens.consumedAt),
            gt(passwordResetTokens.expiresAt, now),
          ),
        )
        .returning({ id: passwordResetTokens.id });

      if (!consumed) {
        throw new BadRequestException('Mã đặt lại mật khẩu không hợp lệ hoặc đã hết hạn');
      }

      await tx
        .update(users)
        .set({ passwordHash, updatedAt: now })
        .where(eq(users.id, user!.id));

      await tx
        .update(refreshTokens)
        .set({ revokedAt: now })
        .where(and(eq(refreshTokens.userId, user!.id), isNull(refreshTokens.revokedAt)));
    });

    return { reset: true };
  }

  async changePassword(
    userId: string,
    input: ChangePasswordInput,
  ): Promise<{ changed: true }> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .limit(1);

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Tài khoản không còn hoạt động');
    }

    const validCurrent = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!validCurrent) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác');
    }

    const passwordHash = await bcrypt.hash(input.newPassword, 10);
    const now = new Date();

    await this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash, updatedAt: now })
        .where(eq(users.id, user.id));

      await tx
        .update(refreshTokens)
        .set({ revokedAt: now })
        .where(and(eq(refreshTokens.userId, user.id), isNull(refreshTokens.revokedAt)));
    });

    return { changed: true };
  }

  async getProfile(userId: string): Promise<AuthUserDto> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .limit(1);

    if (!user) {
      throw new UnauthorizedException('Không tìm thấy tài khoản');
    }
    return this.toAuthUserDto(user);
  }

  async logoutAllUserDevices(userId: string): Promise<{ loggedOut: true }> {
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
    return { loggedOut: true };
  }

  /**
   * Yêu cầu bắt buộc của Apple App Store & Google Play Store: Cho phép người dùng tự xóa tài khoản.
   */
  async requestAccountDeletion(userId: string): Promise<{ deleted: true }> {
    await this.db.transaction(async (tx) => {
      await tx
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(eq(refreshTokens.userId, userId));

      await tx
        .update(users)
        .set({
          status: 'DELETED',
          deletedAt: new Date(),
          updatedAt: new Date(),
          email: `deleted_${Date.now()}_${userId}@deleted.crewlink.vn`,
          phone: null,
        })
        .where(eq(users.id, userId));
    });

    return { deleted: true };
  }

  private resolveOtpTarget(input: {
    identifier?: string;
    email?: string;
    phone?: string;
  }): { email: string | null; phone: string | null } {
    let email = input.email?.trim().toLowerCase() || null;
    let phone = input.phone?.trim() || null;

    const identifier = input.identifier?.trim();
    if (identifier) {
      if (identifier.includes('@')) {
        email = email ?? identifier.toLowerCase();
      } else {
        phone = phone ?? identifier;
      }
    }

    if (!email && !phone) {
      throw new BadRequestException('Vui lòng cung cấp Email hoặc Số điện thoại');
    }

    return { email, phone };
  }

  private async issueSessionTokens(
    user: typeof users.$inferSelect,
    deviceName?: string,
  ): Promise<AuthSessionResponse> {
    const accessSecret =
      this.config.get<string>('JWT_ACCESS_SECRET') ??
      'change_me_access_secret_at_least_32_chars_long';

    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
      },
      {
        secret: accessSecret,
        expiresIn: this.accessExpiresSeconds,
      },
    );

    const rawRefreshSecret = randomBytes(32).toString('hex');
    const tokenHash = this.hashSecret(rawRefreshSecret);
    const expiresAt = new Date(Date.now() + this.refreshExpiresDays * 86400000);

    const [insertedRefresh] = await this.db
      .insert(refreshTokens)
      .values({
        userId: user.id,
        tokenHash,
        deviceName: deviceName ?? 'Mobile Device',
        expiresAt,
      })
      .returning({ id: refreshTokens.id });

    return {
      user: this.toAuthUserDto(user),
      accessToken,
      refreshToken: `${insertedRefresh.id}.${rawRefreshSecret}`,
      expiresInSeconds: this.accessExpiresSeconds,
    };
  }

  private hashSecret(rawSecret: string): string {
    return createHash('sha256').update(rawSecret).digest('hex');
  }

  private verifySecret(rawSecret: string, storedHash: string): boolean {
    const computedHex = this.hashSecret(rawSecret);
    if (storedHash.length !== computedHex.length || !/^[0-9a-f]+$/i.test(storedHash)) {
      return false;
    }
    try {
      return timingSafeEqual(
        Buffer.from(computedHex, 'hex'),
        Buffer.from(storedHash, 'hex'),
      );
    } catch {
      return false;
    }
  }

  private toAuthUserDto(user: typeof users.$inferSelect): AuthUserDto {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
      phoneVerified: user.phoneVerified,
    };
  }
}
