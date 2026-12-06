import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NotificationService } from './notification.service';

@Component({
  selector: 'app-toasts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toasts" aria-live="polite">
      @for (toast of notifications.toasts(); track toast.id) {
        <div class="toast" [class.error]="toast.kind === 'error'" role="alert">
          <p>{{ toast.message }}</p>
          @if (toast.traceId) {
            <p class="trace">
              Reference: <code>{{ toast.traceId }}</code>
            </p>
          }
          <button type="button" (click)="notifications.dismiss(toast.id)">Dismiss</button>
        </div>
      }
    </div>
  `,
  styles: `
    .toasts {
      position: fixed;
      right: 1rem;
      bottom: 1rem;
      display: grid;
      gap: 0.5rem;
      max-width: 24rem;
    }
    .toast {
      padding: 0.75rem 1rem;
      border-radius: 0.5rem;
      background: #eef2ff;
      color: #1e1b4b;
    }
    .toast.error {
      background: #fef2f2;
      color: #7f1d1d;
    }
    .toast p {
      margin: 0 0 0.25rem;
    }
    .trace {
      font-size: 0.8rem;
    }
  `,
})
export class Toasts {
  protected readonly notifications = inject(NotificationService);
}
