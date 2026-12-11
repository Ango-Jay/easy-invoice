import type { AuthSession, NonceResponse } from '@easyfast-invoice/shared-types';
import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import { ACCESS_COOKIE } from './auth.constants';
import { AuthService } from './auth.service';
import type { AuthenticatedRequest } from './auth.types';
import { VerifySignatureDto } from './dto/verify-signature.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  private readonly secureCookies: boolean;

  constructor(
    private readonly authService: AuthService,
    configService: ConfigService,
  ) {
    this.secureCookies = configService.get<string>('nodeEnv') === 'production';
  }

  @Get('nonce')
  nonce(): Promise<NonceResponse> {
    return this.authService.issueNonce();
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  async verify(
    @Body() dto: VerifySignatureDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSession> {
    const { token, session } = await this.authService.verify(dto);
    res.cookie(ACCESS_COOKIE, token, {
      ...this.cookieOptions(),
      maxAge: this.authService.accessTokenTtlSeconds * 1000,
    });
    return session;
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@Req() req: AuthenticatedRequest): Promise<AuthSession> {
    const token = (req.cookies as Record<string, string>)[ACCESS_COOKIE];
    const { expiresAt } = await this.authService.authenticate(token);
    return this.authService.session(req.user, expiresAt);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.authService.logout((req.cookies as Record<string, string> | undefined)?.[ACCESS_COOKIE]);
    res.clearCookie(ACCESS_COOKIE, this.cookieOptions());
  }

  private cookieOptions(): CookieOptions {
    // SameSite=Strict + httpOnly: the dashboard is same-origin (Next proxies /api),
    // so cross-site requests never carry the session.
    return { httpOnly: true, sameSite: 'strict', secure: this.secureCookies, path: '/' };
  }
}
