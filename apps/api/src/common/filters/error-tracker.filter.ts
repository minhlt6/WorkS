import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ErrorTrackerService } from '../services/error-tracker.service';

@Catch()
export class ErrorTrackerExceptionFilter implements ExceptionFilter {
  constructor(private readonly errorTracker: ErrorTrackerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { id?: string; user?: { sub?: string } }>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();

      if (status >= 500) {
        this.errorTracker.captureException(exception, {
          requestId: request?.id ? String(request.id) : undefined,
          method: request?.method,
          path: request?.url,
          userId: request?.user?.sub,
          statusCode: status,
        });
      }

      if (typeof body === 'string') {
        response.status(status).json({
          statusCode: status,
          message: body,
        });
      } else {
        response.status(status).json(body);
      }
      return;
    }

    const maybeStatus =
      typeof exception === 'object' && exception !== null
        ? ((exception as { status?: number; statusCode?: number }).status ??
          (exception as { statusCode?: number }).statusCode)
        : undefined;

    if (typeof maybeStatus === 'number' && maybeStatus >= 400 && maybeStatus < 500) {
      const message =
        exception instanceof Error ? exception.message : 'Bad request';
      response.status(maybeStatus).json({
        statusCode: maybeStatus,
        message,
      });
      return;
    }

    const status = HttpStatus.INTERNAL_SERVER_ERROR;
    this.errorTracker.captureException(exception, {
      requestId: request?.id ? String(request.id) : undefined,
      method: request?.method,
      path: request?.url,
      userId: request?.user?.sub,
      statusCode: status,
    });

    response.status(status).json({
      statusCode: status,
      message: 'Internal server error',
    });
  }
}
