/**
 * Transport-agnostic errors thrown by services. The HTTP exception filter and the
 * MCP tool runner each map them to their own wire format.
 */
export type DomainErrorKind =
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION'
  | 'FORBIDDEN'
  | 'POLICY'
  | 'CHAIN'
  | 'CONFIGURATION';

export abstract class DomainError extends Error {
  abstract readonly kind: DomainErrorKind;
}

export class NotFoundError extends DomainError {
  readonly kind = 'NOT_FOUND' as const;
  constructor(readonly resource: 'invoice' | 'payment request' | 'agent key') {
    super(`${resource[0].toUpperCase()}${resource.slice(1)} not found`);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends DomainError {
  readonly kind = 'CONFLICT' as const;
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class ValidationError extends DomainError {
  readonly kind = 'VALIDATION' as const;
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class ForbiddenError extends DomainError {
  readonly kind = 'FORBIDDEN' as const;
  constructor(message: string) {
    super(message);
    this.name = 'ForbiddenError';
  }
}

/** A spending limit or approval rule blocked the action. */
export class PolicyError extends DomainError {
  readonly kind = 'POLICY' as const;
  constructor(message: string) {
    super(message);
    this.name = 'PolicyError';
  }
}

/** The chain rejected a transaction (revert) or a call failed. Message is safe to show. */
export class ChainError extends DomainError {
  readonly kind = 'CHAIN' as const;
  constructor(
    message: string,
    readonly reason?: string,
  ) {
    super(message);
    this.name = 'ChainError';
  }
}

export class ConfigurationError extends DomainError {
  readonly kind = 'CONFIGURATION' as const;
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

export function isDomainError(error: unknown): error is DomainError {
  return error instanceof DomainError;
}

/** Errors the caller can fix by changing their input; everything else is a server fault. */
export function isClientFacing(error: unknown): error is DomainError {
  return isDomainError(error) && error.kind !== 'CONFIGURATION';
}
