import { ChangeDetectionStrategy, Component, inject, resource, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiError } from '../../core/errors/api-error';
import { applyServerErrors } from '../../core/errors/apply-server-errors';
import { NotificationService } from '../../core/notifications/notification.service';
import { TodoItemDto } from '../../core/api/generated/models/todo-item-dto';
import { TodoItemsService } from './todo-items.service';

/** Must match TodoItem.TitleMaxLength on the server. */
export const titleMaxLength = 200;

@Component({
  selector: 'app-todo-items-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './todo-items-page.html',
  styleUrl: './todo-items-page.scss',
})
export class TodoItemsPage {
  private readonly todos = inject(TodoItemsService);
  private readonly notifications = inject(NotificationService);

  protected readonly titleMaxLength = titleMaxLength;
  protected readonly items = resource({ loader: () => this.todos.list(1) });
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly form = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(titleMaxLength)],
    }),
  });

  protected async add(): Promise<void> {
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.formError.set(null);
    try {
      await this.todos.create(this.form.controls.title.value);
      this.form.reset();
      this.items.reload();
    } catch (error) {
      // 400 → messages under the fields. Shared failures (401/403/5xx/offline) were
      // already reported by the error interceptor; still clear the saving state.
      if (!applyServerErrors(this.form, error) && isOwnError(error))
        this.formError.set(error.message);
    } finally {
      this.saving.set(false);
    }
  }

  protected async complete(item: TodoItemDto): Promise<void> {
    await this.run(() => this.todos.complete(item.id));
  }

  protected async remove(item: TodoItemDto): Promise<void> {
    await this.run(() => this.todos.delete(item.id));
  }

  /** Runs a row action, then reloads: on 404/409 the list on screen was stale. */
  private async run(action: () => Promise<unknown>): Promise<void> {
    try {
      await action();
    } catch (error) {
      if (isOwnError(error)) this.notifications.info(error.message);
    } finally {
      this.items.reload();
    }
  }
}

/** 4xx errors this page must explain itself (the interceptor handles 401/403/5xx/offline). */
function isOwnError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 401 &&
    error.status !== 403
  );
}
