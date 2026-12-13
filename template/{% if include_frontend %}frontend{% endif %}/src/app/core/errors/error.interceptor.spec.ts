import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { FakeAuth, provideFakeAuth } from '../../../testing/fake-auth';
import { NotificationService } from '../notifications/notification.service';
import { ApiError } from './api-error';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let notifications: NotificationService;
  let auth: FakeAuth;

  beforeEach(() => {
    auth = new FakeAuth();
    TestBed.configureTestingModule({
      providers: [
        provideFakeAuth(auth),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    notifications = TestBed.inject(NotificationService);
  });

  afterEach(() => backend.verify());

  /** Sends a GET, answers it with the given error and returns what the caller receives. */
  async function failWith(status: number, body: object | string | null = null): Promise<unknown> {
    const call = firstValueFrom(http.get('/api/v1/things'));
    backend.expectOne('/api/v1/things').flush(body, { status, statusText: 'Error' });
    return call.then(
      () => expect.fail('request should have failed'),
      (error: unknown) => error,
    );
  }

  it('rethrows an error response as ApiError with message, code, traceId and field errors', async () => {
    const error = await failWith(400, {
      success: false,
      message: 'One or more validation errors occurred.',
      code: 'Validation',
      traceId: '00-abc-01',
      errors: { Title: ['Title is required.'] },
    });

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.message).toBe('One or more validation errors occurred.');
    expect(apiError.code).toBe('Validation');
    expect(apiError.traceId).toBe('00-abc-01');
    expect(apiError.fieldErrors).toEqual({ Title: ['Title is required.'] });
    expect(notifications.toasts()).toEqual([]);
  });

  it('leaves 404 and 409 to the caller without a toast', async () => {
    await failWith(404, { success: false, message: 'Not found' });
    await failWith(409, { success: false, message: 'Already done' });

    expect(notifications.toasts()).toEqual([]);
  });

  it('on 401 sends the user to sign in again', async () => {
    const error = await failWith(401);

    expect(error).toBeInstanceOf(ApiError);
    expect(auth.signIn).toHaveBeenCalledOnce();
    expect(notifications.toasts()).toEqual([]);
  });

  it('leaves a 401 from the auth endpoints (wrong password) to the login page', async () => {
    const call = firstValueFrom(http.post('/api/v1/auth/login', {}));
    backend
      .expectOne('/api/v1/auth/login')
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(call).rejects.toBeInstanceOf(ApiError);
    expect(auth.signIn).not.toHaveBeenCalled();
  });

  it('on 403 tells the user they lack permission', async () => {
    await failWith(403);

    expect(notifications.toasts()).toMatchObject([
      { kind: 'error', message: 'You do not have permission to do that.' },
    ]);
  });

  it('on 500 shows a toast with the traceId and still rethrows', async () => {
    const error = await failWith(500, {
      success: false,
      message: 'An unexpected error occurred.',
      traceId: '00-trace-01',
    });

    expect((error as ApiError).status).toBe(500);
    expect(notifications.toasts()).toMatchObject([{ kind: 'error', traceId: '00-trace-01' }]);
  });

  it('on a network failure (status 0) reports the server as unreachable', async () => {
    const call = firstValueFrom(http.get('/api/v1/things'));
    backend.expectOne('/api/v1/things').error(new ProgressEvent('error'));

    const error = await call.catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(0);
    expect(notifications.toasts()[0].message).toContain('Cannot reach the server');
  });

  it('copes with an error body that is not the API wrapper', async () => {
    const error = (await failWith(502, '<html>Bad gateway</html>')) as ApiError;

    expect(error.message).toBe('Error');
    expect(error.fieldErrors).toEqual({});
    expect(error.traceId).toBeUndefined();
  });
});
