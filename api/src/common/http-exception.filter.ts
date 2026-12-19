import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';

/**
 * Last line of defence: every failure becomes a JSON answer with no stack trace.
 * Logs carry only method, path and error name: request bodies may hold notice text and photos.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Error');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (response.headersSent) return;
      if (typeof body === 'string') {
        response.status(status).json({ statusCode: status, message: body });
      } else {
        response.status(status).json(body);
      }
      return;
    }

    const name = exception instanceof Error ? exception.name : 'UnknownError';
    this.logger.error(`${request.method} ${request.path} failed: ${name}`);
    if (response.headersSent) return;
    response.status(500).json({
      statusCode: 500,
      code: 'server_error',
      message: 'Something went wrong. Please try again.',
    });
  }
}
