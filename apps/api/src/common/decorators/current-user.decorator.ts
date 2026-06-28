import { createParamDecorator, ExecutionContext } from '@nestjs/common';

import { JwtPayload } from '@modules/auth/interfaces/jwt-payload.interface';

export const CurrentUser = createParamDecorator(
  (data: keyof JwtPayload | undefined, context: ExecutionContext): JwtPayload | JwtPayload[keyof JwtPayload] => {
    const request = context.switchToHttp().getRequest<{ user: JwtPayload }>();
    return data ? request.user[data] : request.user;
  },
);
