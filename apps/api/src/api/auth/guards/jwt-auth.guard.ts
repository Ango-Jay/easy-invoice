import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ACCESS_COOKIE } from '../auth.constants';
import { AuthService } from '../auth.service';
import type { AuthenticatedRequest } from '../auth.types';

/** Requires a valid operator session cookie (set by POST /auth/verify). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = (req.cookies as Record<string, string> | undefined)?.[ACCESS_COOKIE];
    const { operator } = await this.authService.authenticate(token);
    req.user = operator;
    return true;
  }
}
