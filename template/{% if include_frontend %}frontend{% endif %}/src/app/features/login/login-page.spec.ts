import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { errorInterceptor } from '../../core/errors/error.interceptor';
import { NotificationService } from '../../core/notifications/notification.service';
import { LoginPage } from './login-page';

/** Real AuthService + interceptors; only the network is fake. */
describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let backend: HttpTestingController;
  let router: Router;
  let el: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(LoginPage);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => backend.verify());

  async function submit(userName: string, password: string): Promise<void> {
    const input = (id: string, value: string) => {
      const field = el.querySelector<HTMLInputElement>(`#${id}`)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
    };
    input('userName', userName);
    input('password', password);
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await fixture.whenStable();
  }

  it('signs in and goes back to the page the user came from', async () => {
    fixture.componentRef.setInput('returnUrl', '/items');
    await submit('alice', 'correct horse battery');

    backend.expectOne('/api/v1/auth/login').flush({
      success: true,
      message: 'Success',
      data: {
        accessToken: 'a',
        expiresAt: '2026-01-01T00:00:00Z',
        user: { id: '1', userName: 'alice', role: 'User' },
      },
    });
    await vi.waitFor(() => expect(router.navigateByUrl).toHaveBeenCalledWith('/items'));
  });

  it('never redirects off-site', async () => {
    fixture.componentRef.setInput('returnUrl', 'https://evil.example');
    await submit('alice', 'correct horse battery');

    backend.expectOne('/api/v1/auth/login').flush({
      success: true,
      message: 'Success',
      data: {
        accessToken: 'a',
        expiresAt: '2026-01-01T00:00:00Z',
        user: { id: '1', userName: 'alice', role: 'User' },
      },
    });
    await vi.waitFor(() => expect(router.navigateByUrl).toHaveBeenCalledWith('/'));
  });

  it('shows the server message on wrong credentials, clears the password and stays', async () => {
    await submit('alice', 'wrong');

    backend.expectOne('/api/v1/auth/login').flush(
      {
        success: false,
        message: 'User name or password is incorrect.',
        code: 'Auth.InvalidCredentials',
      },
      { status: 401, statusText: 'Unauthorized' },
    );
    await vi.waitFor(() =>
      expect(el.querySelector('[role=alert]')?.textContent).toContain(
        'User name or password is incorrect.',
      ),
    );
    expect(el.querySelector<HTMLInputElement>('#password')!.value).toBe('');
    expect(router.navigate).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('leaves server errors to the toast', async () => {
    await submit('alice', 'pw');

    backend
      .expectOne('/api/v1/auth/login')
      .flush(
        { success: false, message: 'boom', traceId: 't' },
        { status: 500, statusText: 'Error' },
      );
    await vi.waitFor(() => expect(TestBed.inject(NotificationService).toasts()).toHaveLength(1));
    expect(el.querySelector('[role=alert]')).toBeNull();
  });

  it('does not call the API with empty fields', async () => {
    await submit('', '');

    backend.expectNone('/api/v1/auth/login');
    expect(el.textContent).toContain('User name is required.');
    expect(el.textContent).toContain('Password is required.');
  });
});
