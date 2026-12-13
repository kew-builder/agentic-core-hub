import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { FakeAuth, provideFakeAuth } from '../../../testing/fake-auth';
import { AuthTokenDto } from '../api/generated/models/auth-token-dto';
import { authGuard, safeReturnUrl } from './auth.guard';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

function token(accessToken: string): { success: true; message: string; data: AuthTokenDto } {
  return {
    success: true,
    message: 'Success',
    data: {
      accessToken,
      expiresAt: '2026-01-01T00:15:00Z',
      user: { id: 'u-1', userName: 'alice', role: 'User' },
    },
  };
}

const unauthorized = { status: 401, statusText: 'Unauthorized' };

describe('AuthService', () => {
  let auth: AuthService;
  let backend: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthService);
    backend = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => backend.verify());

  it('keeps the access token in memory after login', async () => {
    const done = auth.login('alice', 'pw');
    const req = backend.expectOne('/api/v1/auth/login');
    expect(req.request.body).toEqual({ userName: 'alice', password: 'pw' });
    req.flush(token('access-1'));
    await done;

    expect(auth.isSignedIn()).toBe(true);
    expect(auth.userName()).toBe('alice');
    expect(auth.role()).toBe('User');
    expect(auth.accessToken()).toBe('access-1');
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });

  it('shares one refresh between concurrent callers', async () => {
    const first = auth.refresh();
    const second = auth.refresh();
    backend.expectOne('/api/v1/auth/refresh').flush(token('access-2'));

    expect(await first).toBe('access-2');
    expect(await second).toBe('access-2');
    expect(auth.accessToken()).toBe('access-2');
  });

  it('is signed out when the refresh cookie is missing or revoked', async () => {
    const restored = auth.restoreSession();
    backend.expectOne('/api/v1/auth/refresh').flush(null, unauthorized);
    await restored;

    expect(auth.isSignedIn()).toBe(false);
    expect(auth.userName()).toBeNull();
    expect(auth.accessToken()).toBeNull();
  });

  it('signIn goes to the login page and remembers where the user was', () => {
    vi.spyOn(router, 'url', 'get').mockReturnValue('/items?page=2');

    auth.signIn();

    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/items?page=2' },
    });
  });

  it('signIn from the login page does not nest returnUrl', () => {
    vi.spyOn(router, 'url', 'get').mockReturnValue('/login?returnUrl=%2F');

    auth.signIn();

    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: {} });
  });

  it('signOut revokes the session on the server even if that call fails', async () => {
    const login = auth.login('alice', 'pw');
    backend.expectOne('/api/v1/auth/login').flush(token('access-1'));
    await login;

    const out = auth.signOut();
    backend.expectOne('/api/v1/auth/logout').flush(null, { status: 500, statusText: 'Error' });
    await expect(out).rejects.toBeTruthy();

    expect(auth.isSignedIn()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: FakeAuth;

  beforeEach(() => {
    auth = new FakeAuth();
    TestBed.configureTestingModule({
      providers: [
        provideFakeAuth(auth),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('sends the access token to our API only', () => {
    void firstValueFrom(http.get('/api/v1/todo-items'));
    void firstValueFrom(http.post('/api/v1/auth/refresh', null));
    void firstValueFrom(http.get('https://other.example/api/v1/x'));

    expect(backend.expectOne('/api/v1/todo-items').request.headers.get('Authorization')).toBe(
      'Bearer access-1',
    );
    expect(backend.expectOne('/api/v1/auth/refresh').request.headers.has('Authorization')).toBe(
      false,
    );
    expect(
      backend.expectOne('https://other.example/api/v1/x').request.headers.has('Authorization'),
    ).toBe(false);
  });

  it('on 401 refreshes once and retries with the new token', async () => {
    auth.refresh.mockResolvedValue('access-2');
    const call = firstValueFrom(http.get('/api/v1/todo-items'));

    backend.expectOne('/api/v1/todo-items').flush(null, unauthorized);
    await vi.waitFor(() => expect(auth.refresh).toHaveBeenCalledOnce());
    const retry = backend.expectOne('/api/v1/todo-items');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer access-2');
    retry.flush({ ok: true });

    expect(await call).toEqual({ ok: true });
  });

  it('passes the 401 on when the session cannot be refreshed', async () => {
    const call = firstValueFrom(http.get('/api/v1/todo-items'));

    backend.expectOne('/api/v1/todo-items').flush(null, unauthorized);

    await expect(call).rejects.toMatchObject({ status: 401 });
    expect(auth.refresh).toHaveBeenCalledOnce();
  });

  it('does not refresh on other errors', async () => {
    const call = firstValueFrom(http.get('/api/v1/todo-items'));

    backend.expectOne('/api/v1/todo-items').flush(null, { status: 403, statusText: 'Forbidden' });

    await expect(call).rejects.toMatchObject({ status: 403 });
    expect(auth.refresh).not.toHaveBeenCalled();
  });

  it('sends no header while signed out', () => {
    auth.token.set(null);
    void firstValueFrom(http.get('/api/v1/todo-items'));

    expect(backend.expectOne('/api/v1/todo-items').request.headers.has('Authorization')).toBe(
      false,
    );
  });
});

describe('authGuard', () => {
  let auth: FakeAuth;

  beforeEach(() => {
    auth = new FakeAuth();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideFakeAuth(auth)] });
  });

  const run = () =>
    TestBed.runInInjectionContext(() => authGuard({} as never, { url: '/items' } as never));

  it('lets signed-in users through', () => {
    expect(run()).toBe(true);
  });

  it('sends signed-out users to /login with a returnUrl', () => {
    auth.isSignedIn.set(false);

    const result = run() as UrlTree;

    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/login?returnUrl=%2Fitems');
  });

  it.each([
    ['/items?page=2', '/items?page=2'],
    ['https://evil.example', '/'],
    ['//evil.example', '/'],
    ['/\\evil.example', '/'],
    [undefined, '/'],
  ])('safeReturnUrl(%s) = %s', (value, expected) => {
    expect(safeReturnUrl(value)).toBe(expected);
  });
});
