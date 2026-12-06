import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { FakeAuth, provideFakeAuth } from '../testing/fake-auth';
import { App } from './app';
import { NotificationService } from './core/notifications/notification.service';

describe('App', () => {
  let auth: FakeAuth;

  beforeEach(() => {
    auth = new FakeAuth();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideFakeAuth(auth)],
    });
    TestBed.inject(Title).setTitle('Acme');
  });

  it('shows the app name, the user and a sign-out button only when signed in', async () => {
    auth.isSignedIn.set(false);
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.brand')!.textContent).toBe('Acme');
    expect(el.querySelector('header button')).toBeNull();

    auth.isSignedIn.set(true);
    await fixture.whenStable();
    expect(el.querySelector('.user')!.textContent).toContain('alice');
    expect(el.querySelector('header button')!.textContent).toBe('Sign out');
  });

  it('signs out at the identity provider', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('header button')!
      .click();

    expect(auth.signOut).toHaveBeenCalledOnce();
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
