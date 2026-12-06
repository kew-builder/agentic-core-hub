import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

/**
 * Placeholder until your identity provider is wired in (see AuthService).
 * In development you can paste a token from `dotnet user-jwts create` (see README).
 */
@Component({
  selector: 'app-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  template: `
    <h1>Sign in</h1>
    <p>Sign-in is handled by your identity provider. It is not connected yet.</p>
    <form [formGroup]="form" (ngSubmit)="signIn()">
      <label for="token">Development token</label>
      <textarea id="token" rows="4" formControlName="token"></textarea>
      <button type="submit" [disabled]="form.invalid">Sign in with token</button>
    </form>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Bound from the query string by withComponentInputBinding(). */
  readonly returnUrl = input<string>('/');
  protected readonly form = new FormGroup({
    token: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected signIn(): void {
    this.auth.signIn(this.form.controls.token.value.trim());
    void this.router.navigateByUrl(this.returnUrl().startsWith('/') ? this.returnUrl() : '/');
  }
}
