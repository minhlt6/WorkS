import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@crewlink/shared-types';

export const ROLES_KEY = 'crewlink_roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
