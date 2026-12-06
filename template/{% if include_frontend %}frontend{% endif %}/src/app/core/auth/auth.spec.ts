import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { authGuard } from './auth.guard';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('auth', () => {
  let auth: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    auth = TestBed.inject(AuthService);
  });

  it('keeps the token for the tab and forgets it on sign out', () => {
    auth.signIn('token-1');
    expect(sessionStorage.getItem('access_token')).toBe('token-1');
    expect(auth.isSignedIn()).toBe(true);

    auth.signOut();
    expect(sessionStorage.getItem('access_token')).toBeNull();
    expect(auth.isSignedIn()).toBe(false);
  });

  it('sends the token to our API only', () => {
    auth.signIn('token-1');
    const http = TestBed.inject(HttpClient);
    const backend = TestBed.inject(HttpTestingController);

    http.get('/api/v1/todo-items').subscribe();
    http.get('https://other.example.com/api/v1/data').subscribe();

    expect(backend.expectOne('/api/v1/todo-items').request.headers.get('Authorization')).toBe(
      'Bearer token-1',
    );
    expect(
      backend
        .expectOne('https://other.example.com/api/v1/data')
        .request.headers.has('Authorization'),
    ).toBe(false);
  });

  it('guard sends signed-out users to login with a return url', () => {
    const state = { url: '/todo' } as RouterStateSnapshot;
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, state),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect((result as UrlTree).toString()).toBe('/login?returnUrl=%2Ftodo');
  });

  it('guard lets signed-in users through', () => {
    auth.signIn('token-1');
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/' } as RouterStateSnapshot),
    );

    expect(result).toBe(true);
  });
});
