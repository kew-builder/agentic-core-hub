import { ErrorHandler, Injectable, inject } from '@angular/core';
import { NotificationService } from '../notifications/notification.service';
import { ApiError } from './api-error';

/**
 * Last line of defence for errors nobody caught (bugs, unhandled promise rejections).
 * Needs provideBrowserGlobalErrorListeners() in app.config.ts, or errors thrown in
 * promises and event listeners never get here.
 */
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly notifications = inject(NotificationService);

  handleError(error: unknown): void {
    console.error(error);
    // API errors were already reported by the error interceptor where users need to know.
    if (error instanceof ApiError) return;
    this.notifications.error('Something went wrong. Reload the page and try again.');
  }
}
