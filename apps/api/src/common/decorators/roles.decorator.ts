import { SetMetadata } from '@nestjs/common';
import { SystemRole } from '@modules/users/entities/user.entity';

import { ROLES_KEY } from '@common/constants/roles.constant';

export const Roles = (...roles: SystemRole[]) => SetMetadata(ROLES_KEY, roles);
