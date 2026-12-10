import type { Request } from 'express';

export type AuthenticatedOperator = {
  /** Checksummed wallet address of the signed-in operator. */
  address: string;
};

export type AccessTokenPayload = {
  sub: string;
  typ: 'access';
};

export type AuthenticatedRequest = Request & {
  user: AuthenticatedOperator;
};
