import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { Toasts } from './core/notifications/toasts';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, Toasts],
  template: `
    <header>
      <a routerLink="/" class="brand">{{ appName }}</a>
      @if (auth.isSignedIn()) {
        <span class="user">
          {{ auth.userName() }}
          <button type="button" (click)="auth.signOut()">Sign out</button>
        </span>
      }
    </header>
    <main>
      <router-outlet />
    </main>
    <app-toasts />
  `,
  styles: `
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.75rem 1rem;
      border-bottom: 1px solid #e5e7eb;
    }
    .brand {
      font-weight: 700;
      text-decoration: none;
      color: inherit;
    }
    .user {
      display: flex;
      gap: 0.75rem;
      align-items: center;
    }
    main {
      max-width: 40rem;
      margin: 0 auto;
      padding: 1rem;
    }
  `,
})
export class App {
  protected readonly auth = inject(AuthService);
  /** The project name, set once in index.html. */
  protected readonly appName = inject(Title).getTitle();
}
