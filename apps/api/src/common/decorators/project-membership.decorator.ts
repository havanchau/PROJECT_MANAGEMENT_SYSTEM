import { createParamDecorator, ExecutionContext } from '@nestjs/common';

import { ProjectMember } from '@modules/projects/entities/project-member.entity';

export const ProjectMembership = createParamDecorator(
  (data: keyof ProjectMember | undefined, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<{ projectMembership?: ProjectMember }>();
    const membership = request.projectMembership;
    return data && membership ? membership[data] : membership;
  },
);
