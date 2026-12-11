import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AUTH_NONCE_STORE } from './contracts/nonce.store';
import { SESSION_STORE } from './contracts/session.store';
import { SIGNATURE_VERIFIER } from './contracts/signature-verifier';
import { AuthNonceEntity } from './entities/auth-nonce.entity';
import { AuthSessionEntity } from './entities/auth-session.entity';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { TypeOrmNonceStore } from './providers/typeorm-nonce.store';
import { TypeOrmSessionStore } from './providers/typeorm-session.store';
import { ViemSiweVerifierProvider } from './providers/viem-siwe-verifier.provider';

@Module({
  imports: [
    TypeOrmModule.forFeature([AuthNonceEntity, AuthSessionEntity]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('auth.jwtAccessSecret'),
        signOptions: { algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    TypeOrmNonceStore,
    TypeOrmSessionStore,
    ViemSiweVerifierProvider,
    { provide: AUTH_NONCE_STORE, useExisting: TypeOrmNonceStore },
    { provide: SESSION_STORE, useExisting: TypeOrmSessionStore },
    { provide: SIGNATURE_VERIFIER, useExisting: ViemSiweVerifierProvider },
    AuthService,
    JwtAuthGuard,
  ],
  exports: [AuthService, JwtAuthGuard],
})
export class AuthModule {}
