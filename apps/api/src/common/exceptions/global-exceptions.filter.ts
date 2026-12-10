import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { ApiErrorBody } from '@easyfast-invoice/shared-types';
import type { Request, Response } from 'express';
import { isDomainError, type DomainErrorKind } from '../errors/domain-errors';

const DOMAIN_STATUS: Record<DomainErrorKind, HttpStatus> = {
  NOT_FOUND: HttpStatus.NOT_FOUND,
  CONFLICT: HttpStatus.CONFLICT,
  VALIDATION: HttpStatus.BAD_REQUEST,
  FORBIDDEN: HttpStatus.FORBIDDEN,
  POLICY: HttpStatus.UNPROCESSABLE_ENTITY,
  CHAIN: HttpStatus.BAD_GATEWAY,
  CONFIGURATION: HttpStatus.INTERNAL_SERVER_ERROR,
};

@Catch()
export class GlobalExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else if (body && typeof body === 'object' && 'message' in body) {
        const raw = (body as { message?: string | string[] }).message;
        if (Array.isArray(raw)) message = raw.join(', ');
        else if (typeof raw === 'string') message = raw;
      }
    } else if (isDomainError(exception)) {
      status = DOMAIN_STATUS[exception.kind];
      // Configuration problems are server faults: never leak their details.
      message = exception.kind === 'CONFIGURATION' ? message : exception.message;
    }

    const stack = exception instanceof Error ? exception.stack : undefined;
    const exceptionName =
      typeof exception === 'object' && exception !== null
        ? (exception.constructor?.name ?? 'Unknown')
        : 'Unknown';

    const logContext = {
      context: 'GlobalExceptionsFilter',
      statusCode: status,
      method: request.method,
      path: request.url,
      message: exception instanceof Error ? exception.message : String(exception),
      timestamp: new Date().toISOString(),
      exceptionName,
      stack,
    };
    const summary = `${request.method} ${request.url} -> ${status} ${message}`;

    if (status < 500) {
      this.logger.warn({ summary, ...logContext, stack: undefined });
    } else {
      this.logger.error({ summary, ...logContext });
    }

    const body: ApiErrorBody = { statusCode: status, message, error: true };
    response.status(status).json(body);
  }
}
