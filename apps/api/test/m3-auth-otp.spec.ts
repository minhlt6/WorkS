import { Global, INestApplication, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { eq } from 'drizzle-orm';
import express from 'express';
import helmet from 'helmet';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuthModule } from '../src/auth/auth.module';
import {
  EmailAndZaloReadyOtpProvider,
  OTP_DELIVERY_PROVIDER,
  OtpDeliveryPayload,
} from '../src/auth/otp.provider';
import { ErrorTrackerExceptionFilter } from '../src/common/filters/error-tracker.filter';
import { AppThrottlerGuard } from '../src/common/guards/app-throttler.guard';
import { ErrorTrackerService } from '../src/common/services/error-tracker.service';
import { DatabaseModule, DRIZZLE_DB, DrizzleDatabase } from '../src/database/database.module';
import { otpCodes, users } from '../src/database/schema';
import { InfraModule } from '../src/infra/infra.module';

@Global()
@Module({
  providers: [Reflector],
  exports: [Reflector],
})
class TestReflectorModule {}

class CapturingOtpProvider extends EmailAndZaloReadyOtpProvider {
  public sentPayloads: OtpDeliveryPayload[] = [];

  constructor(config?: ConfigService) {
    super(config);
  }

  override async sendOtp(payload: OtpDeliveryPayload): Promise<void> {
    this.sentPayloads.push(payload);
    await super.sendOtp(payload);
  }

  getLatestCode(target: string): string | undefined {
    const match = [...this.sentPayloads]
      .reverse()
      .find((p) => p.recipientEmail === target || p.recipientPhone === target);
    return match?.code;
  }
}

describe('M3 Auth, OTP Lockout, Reset/Change Password & Throttling', () => {
  let app: INestApplication;
  let db: DrizzleDatabase;
  let otpCapture: CapturingOtpProvider;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.USE_EMBEDDED_PG = 'true';
    process.env.REDIS_DISABLED = 'true';
    process.env.S3_DISABLED = 'true';
    process.env.THROTTLE_DISABLED = 'false';

    otpCapture = new CapturingOtpProvider();

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
        TestReflectorModule,
        InfraModule,
        DatabaseModule,
        AuthModule,
      ],
      providers: [
        {
          provide: APP_GUARD,
          useClass: AppThrottlerGuard,
        },
      ],
    })
      .overrideProvider(OTP_DELIVERY_PROVIDER)
      .useValue(otpCapture)
      .compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    app.use(helmet());
    app.use(express.json({ limit: '1mb' }));
    app.useGlobalFilters(new ErrorTrackerExceptionFilter(app.get(ErrorTrackerService)));
    app.setGlobalPrefix('api/v1');
    await app.init();

    db = app.get<DrizzleDatabase>(DRIZZLE_DB);
  });

  afterAll(async () => {
    process.env.THROTTLE_DISABLED = 'true';
    await app?.close();
  });

  it('supports phone-only OTP (nullable email) and sets phoneVerified = true on VERIFY_PHONE', async () => {
    const phone = '0912345678';
    const email = 'm3.phone.seafarer@crewlink.vn';

    const regRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Nguyen Van Bien',
        email,
        phone,
        password: 'Password123!',
        role: 'SEAFARER',
      });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.phoneVerified).toBe(false);

    const reqOtpRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({
        phone,
        purpose: 'VERIFY_PHONE',
        channel: 'ZALO_ZNS',
      });
    expect(reqOtpRes.status).toBe(200);
    expect(reqOtpRes.body.sent).toBe(true);

    const [otpRow] = await db
      .select()
      .from(otpCodes)
      .where(eq(otpCodes.targetPhone, phone))
      .limit(1);
    expect(otpRow).toBeDefined();
    expect(otpRow!.email).toBeNull();
    expect(otpRow!.channel).toBe('ZALO_ZNS');

    const code = otpCapture.getLatestCode(phone);
    expect(code).toMatch(/^\d{6}$/);

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({
        phone,
        code,
        purpose: 'VERIFY_PHONE',
      });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.verified).toBe(true);

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${regRes.body.accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.phoneVerified).toBe(true);
  });

  it('locks OTP after 5 wrong attempts (consumedAt set, 6th attempt with real code fails 400)', async () => {
    const email = 'm3.lockout@crewlink.vn';

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Tran Van Khoa',
        email,
        phone: '0987654321',
        password: 'Password123!',
        role: 'SEAFARER',
      });

    const reqRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({ email, purpose: 'VERIFY_EMAIL' });
    expect(reqRes.status).toBe(200);

    const realCode = otpCapture.getLatestCode(email)!;
    const wrongCode = realCode === '000000' ? '111111' : '000000';

    for (let i = 0; i < 5; i++) {
      const failRes = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify')
        .send({ email, code: wrongCode, purpose: 'VERIFY_EMAIL' });
      expect(failRes.status).toBe(400);
    }

    const [lockedRow] = await db
      .select()
      .from(otpCodes)
      .where(eq(otpCodes.email, email))
      .limit(1);
    expect(lockedRow!.attempts).toBe(5);
    expect(lockedRow!.consumedAt).not.toBeNull();

    // Even the real code must now fail with 400 because the OTP is locked
    const realRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email, code: realCode, purpose: 'VERIFY_EMAIL' });
    expect(realRes.status).toBe(400);
  });

  it('completes RESET_PASSWORD OTP -> /auth/reset-password (revoking refresh tokens) and /auth/change-password', async () => {
    const email = 'm3.reset@crewlink.vn';
    const initialPassword = 'OldPassword123!';
    const resetNewPassword = 'ResetPassword456!';
    const finalChangedPassword = 'FinalPassword789!';

    const regRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Le Van Hai',
        email,
        phone: '0933445566',
        password: initialPassword,
        role: 'SEAFARER',
      });
    expect(regRes.status).toBe(201);
    const oldRefreshToken = regRes.body.refreshToken as string;

    // 1. Request RESET_PASSWORD OTP
    const reqResetRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({ identifier: email, purpose: 'RESET_PASSWORD' });
    expect(reqResetRes.status).toBe(200);

    const code = otpCapture.getLatestCode(email)!;
    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email, code, purpose: 'RESET_PASSWORD' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.verified).toBe(true);
    expect(typeof verifyRes.body.resetToken).toBe('string');

    const resetToken = verifyRes.body.resetToken as string;

    // 2. Reset password
    const resetRes = await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ email, resetToken, newPassword: resetNewPassword });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.reset).toBe(true);

    // 3. Single-use resetToken cannot be replayed
    const replayResetRes = await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ email, resetToken, newPassword: 'AnotherPassword1!' });
    expect(replayResetRes.status).toBe(400);

    // 4. Old refresh token must be revoked (401)
    const oldRefreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: oldRefreshToken });
    expect(oldRefreshRes.status).toBe(401);

    // 5. Old password rejected, new password accepted
    const oldLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: email, password: initialPassword });
    expect(oldLoginRes.status).toBe(401);

    const newLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: email, password: resetNewPassword });
    expect(newLoginRes.status).toBe(200);

    const session2Access = newLoginRes.body.accessToken as string;
    const session2Refresh = newLoginRes.body.refreshToken as string;

    // 6. Change password rejects wrong currentPassword
    const badChangeRes = await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${session2Access}`)
      .send({ currentPassword: 'WrongPassword!', newPassword: finalChangedPassword });
    expect(badChangeRes.status).toBe(400);

    // 7. Change password succeeds and revokes refresh token
    const goodChangeRes = await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${session2Access}`)
      .send({ currentPassword: resetNewPassword, newPassword: finalChangedPassword });
    expect(goodChangeRes.status).toBe(200);
    expect(goodChangeRes.body.changed).toBe(true);

    const revokedAfterChange = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: session2Refresh });
    expect(revokedAfterChange.status).toBe(401);

    const finalLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: email, password: finalChangedPassword });
    expect(finalLoginRes.status).toBe(200);
  });

  it('enforces 429 rate-limit burst on POST /api/v1/auth/otp/request (limit 5/60s)', async () => {
    const burstEmail = 'm3.throttle.burst@crewlink.vn';

    for (let i = 0; i < 5; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ email: burstEmail, purpose: 'VERIFY_EMAIL' });
      expect(res.status).toBe(200);
    }

    const throttledRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({ email: burstEmail, purpose: 'VERIFY_EMAIL' });
    expect(throttledRes.status).toBe(429);
  });

  it('blocks cross-target RESET_PASSWORD takeover and unauthenticated VERIFY_PHONE hijack', async () => {
    const victimEmail = 'm3.victim@crewlink.vn';
    const victimPhone = '0919000111';
    const attackerEmail = 'm3.attacker@crewlink.vn';
    const attackerPhone = '0919000222';

    const victimReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Victim Seafarer',
        email: victimEmail,
        phone: victimPhone,
        password: 'VictimPassword123!',
        role: 'SEAFARER',
      });
    expect(victimReg.status).toBe(201);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Attacker Seafarer',
        email: attackerEmail,
        phone: attackerPhone,
        password: 'AttackerPassword123!',
        role: 'SEAFARER',
      });

    // (a) Cross-target RESET_PASSWORD (victimEmail + attackerPhone + channel SMS) -> 400
    const crossResetSms = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({
        email: victimEmail,
        phone: attackerPhone,
        purpose: 'RESET_PASSWORD',
        channel: 'SMS',
      });
    expect(crossResetSms.status).toBe(400);

    // Cross-target RESET_PASSWORD (victimEmail + attackerPhone + channel EMAIL) -> 400
    const crossResetEmail = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({
        email: victimEmail,
        phone: attackerPhone,
        purpose: 'RESET_PASSWORD',
        channel: 'EMAIL',
      });
    expect(crossResetEmail.status).toBe(400);

    // Even if attacker requests OTP for attackerPhone and tries to verify with victimEmail -> 400
    const attackerResetReq = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({
        phone: attackerPhone,
        purpose: 'RESET_PASSWORD',
        channel: 'SMS',
      });
    expect(attackerResetReq.status).toBe(200);
    const attackerCode = otpCapture.getLatestCode(attackerPhone)!;

    const crossVerifyReset = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({
        email: victimEmail,
        phone: attackerPhone,
        code: attackerCode,
        purpose: 'RESET_PASSWORD',
      });
    expect(crossVerifyReset.status).toBe(400);

    // (b) Unauthenticated VERIFY_PHONE with victimEmail + attackerPhone cannot overwrite victim's phone
    const crossVerifyPhoneReq = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({
        email: victimEmail,
        phone: attackerPhone,
        purpose: 'VERIFY_PHONE',
        channel: 'ZALO_ZNS',
      });
    expect(crossVerifyPhoneReq.status).toBe(400);

    // Even if OTP is requested for attackerPhone alone, unauthenticated verify with victimEmail fails 400
    const attackerPhoneReq = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({
        phone: attackerPhone,
        purpose: 'VERIFY_PHONE',
        channel: 'SMS',
      });
    expect(attackerPhoneReq.status).toBe(200);
    const verifyPhoneCode = otpCapture.getLatestCode(attackerPhone)!;

    const crossVerifyPhone = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({
        email: victimEmail,
        phone: attackerPhone,
        code: verifyPhoneCode,
        purpose: 'VERIFY_PHONE',
      });
    expect(crossVerifyPhone.status).toBe(400);

    // Confirm victim's phone was never altered
    const [victimRow] = await db
      .select({ phone: users.phone, phoneVerified: users.phoneVerified })
      .from(users)
      .where(eq(users.email, victimEmail))
      .limit(1);
    expect(victimRow!.phone).toBe(victimPhone);
    expect(victimRow!.phoneVerified).toBe(false);

    // Authenticated user CAN bind and verify a new phone for their own account
    const newVictimPhone = '0919000333';
    const authPhoneReq = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .set('Authorization', `Bearer ${victimReg.body.accessToken}`)
      .send({
        phone: newVictimPhone,
        purpose: 'VERIFY_PHONE',
        channel: 'ZALO_ZNS',
      });
    expect(authPhoneReq.status).toBe(200);
    const authPhoneCode = otpCapture.getLatestCode(newVictimPhone)!;

    const authPhoneVerify = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .set('Authorization', `Bearer ${victimReg.body.accessToken}`)
      .send({
        phone: newVictimPhone,
        code: authPhoneCode,
        purpose: 'VERIFY_PHONE',
      });
    expect(authPhoneVerify.status).toBe(200);

    const [updatedVictim] = await db
      .select({ phone: users.phone, phoneVerified: users.phoneVerified })
      .from(users)
      .where(eq(users.email, victimEmail))
      .limit(1);
    expect(updatedVictim!.phone).toBe(newVictimPhone);
    expect(updatedVictim!.phoneVerified).toBe(true);
  });
});
