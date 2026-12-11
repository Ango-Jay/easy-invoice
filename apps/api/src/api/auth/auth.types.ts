import type { Request } from 'express';

export type AuthenticatedOperator = {
  /** Checksummed wallet address of the signed-in operator. */
  address: string;
};

export type AccessTokenPayload = {
  sub: string;
  typ: 'access';
  /** Server-side session id; the token only works while that session is active. */
  sid: string;
};

export type AuthenticatedRequest = Request & {
  user: AuthenticatedOperator;
};
