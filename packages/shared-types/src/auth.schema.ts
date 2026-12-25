import { z } from 'zod';
import {
  AccountStatusSchema,
  CompanyTypeSchema,
  OtpChannelSchema,
  OtpPurposeSchema,
  PublicRegistrableRoleSchema,
  UserRoleSchema,
} from './enums';

const vnPhoneRegex = /^(0|\+84)[35789][0-9]{8}$/;

export const RegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Họ và tên phải có ít nhất 2 ký tự').max(120),
    email: z.string().trim().email('Email không hợp lệ').toLowerCase(),
    phone: z
      .string()
      .trim()
      .regex(vnPhoneRegex, 'Số điện thoại Việt Nam không hợp lệ')
      .optional()
      .or(z.literal('')),
    password: z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự').max(72),
    role: PublicRegistrableRoleSchema,
    // Nếu đăng ký Nhà tuyển dụng thì có thể truyền ngay tên doanh nghiệp
    companyName: z.string().trim().min(2).max(200).optional(),
    companyType: CompanyTypeSchema.optional(),
  })
  .superRefine((val, ctx) => {
    if (val.role === 'EMPLOYER' && !val.companyName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['companyName'],
        message: 'Vui lòng nhập tên Chủ tàu hoặc Công ty cung ứng thuyền viên',
      });
    }
  });

export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  identifier: z.string().trim().min(3, 'Vui lòng nhập Email hoặc Số điện thoại'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
  deviceName: z.string().trim().max(120).optional(),
});

export type LoginInput = z.infer<typeof LoginSchema>;

export const RequestOtpSchema = z
  .object({
    identifier: z.string().trim().min(3).max(180).optional(),
    email: z.string().trim().email('Email không hợp lệ').toLowerCase().optional(),
    phone: z
      .string()
      .trim()
      .regex(vnPhoneRegex, 'Số điện thoại Việt Nam không hợp lệ')
      .optional(),
    purpose: OtpPurposeSchema,
    channel: OtpChannelSchema.optional(),
  })
  .refine((val) => Boolean(val.email || val.phone || val.identifier), {
    message: 'Vui lòng cung cấp Email, Số điện thoại hoặc thông tin định danh',
  });

export type RequestOtpInput = z.infer<typeof RequestOtpSchema>;

export const VerifyOtpSchema = z
  .object({
    identifier: z.string().trim().min(3).max(180).optional(),
    email: z.string().trim().email('Email không hợp lệ').toLowerCase().optional(),
    phone: z
      .string()
      .trim()
      .regex(vnPhoneRegex, 'Số điện thoại Việt Nam không hợp lệ')
      .optional(),
    code: z.string().trim().length(6, 'Mã OTP gồm 6 chữ số'),
    purpose: OtpPurposeSchema,
  })
  .refine((val) => Boolean(val.email || val.phone || val.identifier), {
    message: 'Vui lòng cung cấp Email, Số điện thoại hoặc thông tin định danh',
  });

export type VerifyOtpInput = z.infer<typeof VerifyOtpSchema>;

export const ResetPasswordSchema = z
  .object({
    identifier: z.string().trim().min(3).max(180).optional(),
    email: z.string().trim().email('Email không hợp lệ').toLowerCase().optional(),
    phone: z
      .string()
      .trim()
      .regex(vnPhoneRegex, 'Số điện thoại Việt Nam không hợp lệ')
      .optional(),
    resetToken: z.string().trim().min(10, 'Mã đặt lại mật khẩu không hợp lệ'),
    newPassword: z.string().min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự').max(72),
  })
  .refine((val) => Boolean(val.email || val.phone || val.identifier), {
    message: 'Vui lòng cung cấp Email, Số điện thoại hoặc thông tin định danh',
  });

export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
  newPassword: z.string().min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự').max(72),
});

export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(20, 'Refresh token không hợp lệ'),
});

export type RefreshTokenInput = z.infer<typeof RefreshTokenSchema>;

export const AuthUserDtoSchema = z.object({
  id: z.string().uuid(),
  fullName: z.string(),
  email: z.string().email(),
  phone: z.string().nullable(),
  role: UserRoleSchema,
  status: AccountStatusSchema,
  emailVerified: z.boolean(),
  phoneVerified: z.boolean().optional(),
});

export type AuthUserDto = z.infer<typeof AuthUserDtoSchema>;

export interface AuthSessionResponse {
  user: AuthUserDto;
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}
