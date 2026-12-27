import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import * as Sentry from '@sentry/node';
import type { Response } from 'express';
import { AppError } from './app-error.js';

const CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  413: 'TOO_LARGE',
  429: 'RATE_LIMITED',
};

/** Gives every error the same shape and never leaks internals. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Error');

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const known = toHttp(exception);
    if (!known) {
      Sentry.captureException(exception);
      this.logger.error(
        exception instanceof Error ? (exception.stack ?? exception.message) : exception,
      );
    }
    const status = known?.status ?? 500;
    response.status(status).json({
      error: {
        code: exception instanceof AppError ? exception.code : (CODES[status] ?? 'INTERNAL'),
        message: known?.message ?? 'Unexpected error',
        details: exception instanceof AppError ? exception.details : {},
      },
    });
  }
}

function toHttp(exception: unknown): { status: number; message: string } | null {
  if (exception instanceof HttpException) {
    return { status: exception.getStatus(), message: exception.message };
  }
  // Errors raised by Express itself, such as invalid JSON or a body that is too large
  if (exception instanceof Error && 'status' in exception && 'expose' in exception) {
    const status = Number(exception.status);
    if (exception.expose && status >= 400 && status < 500) {
      return { status, message: 'Invalid request' };
    }
  }
  return null;
}
