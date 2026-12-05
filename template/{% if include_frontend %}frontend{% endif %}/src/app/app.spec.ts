import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { App } from './app';
import { AuthService } from './core/auth/auth.service';
import { NotificationService } from './core/notifications/notification.service';

describe('App', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    TestBed.inject(Title).setTitle('Acme');
  });

  it('shows the app name and a sign-out button only when signed in', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.brand')!.textContent).toBe('Acme');
    expect(el.querySelector('header button')).toBeNull();

    TestBed.inject(AuthService).signIn('token-1');
    await fixture.whenStable();
    expect(el.querySelector('header button')!.textContent).toBe('Sign out');
  });

  it('signs out and goes to login', async () => {
    TestBed.inject(AuthService).signIn('token-1');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('header button')!
      .click();

    expect(TestBed.inject(AuthService).isSignedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('shows toasts with their trace reference and lets the user dismiss them', async () => {
    const fixture = TestBed.createComponent(App);
    const notifications = TestBed.inject(NotificationService);
    notifications.error('Something went wrong on our side.', '00-trace-01');
    notifications.error('Something went wrong on our side.', '00-trace-01');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelectorAll('.toast')).toHaveLength(1);
    expect(el.querySelector('.toast')!.textContent).toContain('00-trace-01');

    el.querySelector<HTMLButtonElement>('.toast button')!.click();
    await fixture.whenStable();
    expect(el.querySelectorAll('.toast')).toHaveLength(0);
  });
});
