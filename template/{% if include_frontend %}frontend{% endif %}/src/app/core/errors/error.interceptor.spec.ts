import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { NotificationService } from '../notifications/notification.service';
import { ApiError } from './api-error';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let notifications: NotificationService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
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

  it('rethrows a ProblemDetails response as ApiError with code, traceId and field errors', async () => {
    const error = await failWith(400, {
      title: 'One or more validation errors occurred.',
      status: 400,
      code: 'Validation',
      traceId: '00-abc-01',
      errors: { Title: ['Title is required.'] },
    });

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe('Validation');
    expect(apiError.traceId).toBe('00-abc-01');
    expect(apiError.fieldErrors).toEqual({ Title: ['Title is required.'] });
    expect(notifications.toasts()).toEqual([]);
  });

  it('leaves 404 and 409 to the caller without a toast', async () => {
    await failWith(404, { title: 'Not found', status: 404 });
    await failWith(409, { title: 'Already done', status: 409 });

    expect(notifications.toasts()).toEqual([]);
  });

  it('on 401 signs out and goes to login with a return url', async () => {
    const auth = TestBed.inject(AuthService);
    auth.signIn('expired-token');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const error = await failWith(401);

    expect(error).toBeInstanceOf(ApiError);
    expect(auth.isSignedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/' } });
  });

  it('on 403 tells the user they lack permission', async () => {
    await failWith(403);

    expect(notifications.toasts()).toMatchObject([
      { kind: 'error', message: 'You do not have permission to do that.' },
    ]);
  });

  it('on 500 shows a toast with the traceId and still rethrows', async () => {
    const error = await failWith(500, {
      title: 'An error occurred',
      status: 500,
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

  it('copes with a non-ProblemDetails error body', async () => {
    const error = (await failWith(502, '<html>Bad gateway</html>')) as ApiError;

    expect(error.title).toBe('Error');
    expect(error.fieldErrors).toEqual({});
    expect(error.traceId).toBeUndefined();
  });
});
