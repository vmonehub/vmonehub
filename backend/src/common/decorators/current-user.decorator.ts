/**
 * current-user.decorator.ts
 * Extracts the authenticated user from the request object.
 * Usage: @CurrentUser() user: JwtValidatedUser
 */

import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
