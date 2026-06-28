import { SystemRole } from '@modules/users/entities/user.entity';

export const SYSTEM_ROLES = {
  ADMIN: SystemRole.ADMIN,
  USER: SystemRole.USER,
} as const;

export const ROLES_KEY = 'roles';
