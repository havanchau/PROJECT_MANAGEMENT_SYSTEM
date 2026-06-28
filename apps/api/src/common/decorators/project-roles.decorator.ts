import { SetMetadata } from '@nestjs/common';

import { PROJECT_ROLES_KEY } from '@common/constants/project-roles.constant';
import { ProjectRole } from '@modules/projects/entities/project-member.entity';

export const ProjectRoles = (...roles: ProjectRole[]) => SetMetadata(PROJECT_ROLES_KEY, roles);
