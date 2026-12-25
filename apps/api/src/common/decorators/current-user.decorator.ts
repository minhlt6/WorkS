import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { UserRole } from '@crewlink/shared-types';

export interface JwtUserPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtUserPayload => {
    const request = ctx.switchToHttp().getRequest<{ user: JwtUserPayload }>();
    return request.user;
  },
);
