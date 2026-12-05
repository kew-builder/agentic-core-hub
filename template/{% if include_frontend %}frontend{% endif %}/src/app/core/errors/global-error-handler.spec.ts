import { TestBed } from '@angular/core/testing';
import { NotificationService } from '../notifications/notification.service';
import { ApiError } from './api-error';
import { GlobalErrorHandler } from './global-error-handler';

describe('GlobalErrorHandler', () => {
  let handler: GlobalErrorHandler;
  let notifications: NotificationService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [GlobalErrorHandler] });
    handler = TestBed.inject(GlobalErrorHandler);
    notifications = TestBed.inject(NotificationService);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('logs an uncaught bug and tells the user something went wrong', () => {
    const bug = new TypeError('x is undefined');

    handler.handleError(bug);

    expect(console.error).toHaveBeenCalledWith(bug);
    expect(notifications.toasts()).toMatchObject([{ kind: 'error' }]);
  });

  it('does not toast twice for API errors the interceptor already reported', () => {
    handler.handleError(new ApiError(500, 'Error', undefined, 't', {}));

    expect(console.error).toHaveBeenCalled();
    expect(notifications.toasts()).toEqual([]);
  });
});
