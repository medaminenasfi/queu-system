import { HttpException } from '@nestjs/common';

/** An expected error. The web app translates `code`; `message` is for developers. */
export class AppError extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message, status);
  }
}
