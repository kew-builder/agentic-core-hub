import { Injectable, signal } from '@angular/core';

export interface Toast {
  readonly id: number;
  readonly kind: 'error' | 'info';
  readonly message: string;
  /** Shown so users can quote it when reporting a problem; matches the server log. */
  readonly traceId?: string;
}

/** App-wide messages shown by <app-toasts>. Errors stay until dismissed. */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private nextId = 1;
  private readonly _toasts = signal<readonly Toast[]>([]);
  readonly toasts = this._toasts.asReadonly();

  error(message: string, traceId?: string): void {
    this.push({ id: this.nextId++, kind: 'error', message, traceId });
  }

  info(message: string): void {
    this.push({ id: this.nextId++, kind: 'info', message });
  }

  dismiss(id: number): void {
    this._toasts.update((toasts) => toasts.filter((t) => t.id !== id));
  }

  private push(toast: Toast): void {
    // The same failure often hits several requests at once: show it once.
    if (this._toasts().some((t) => t.message === toast.message && t.traceId === toast.traceId))
      return;
    this._toasts.update((toasts) => [...toasts, toast]);
  }
}
