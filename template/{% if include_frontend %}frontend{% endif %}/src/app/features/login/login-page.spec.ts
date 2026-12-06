import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ imports: [LoginPage], providers: [provideRouter([])] });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(LoginPage);
    await fixture.whenStable();
  });

  async function submit(token: string): Promise<void> {
    const el = fixture.nativeElement as HTMLElement;
    const textarea = el.querySelector('textarea')!;
    textarea.value = token;
    textarea.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    el.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
  }

  it('signs in with a pasted token and returns to the requested page', async () => {
    fixture.componentRef.setInput('returnUrl', '/todo');

    await submit('  token-1 \n');

    expect(TestBed.inject(AuthService).token()).toBe('token-1');
    expect(navigate).toHaveBeenCalledWith('/todo');
  });

  it('never redirects off-site', async () => {
    fixture.componentRef.setInput('returnUrl', 'https://evil.example.com');

    await submit('token-1');

    expect(navigate).toHaveBeenCalledWith('/');
  });
});
