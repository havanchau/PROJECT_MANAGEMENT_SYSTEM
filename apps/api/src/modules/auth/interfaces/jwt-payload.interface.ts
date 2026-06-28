import { SystemRole } from '@modules/users/entities/user.entity';

export interface JwtPayload {
  sub: string;
  email: string;
  role: SystemRole;
}
