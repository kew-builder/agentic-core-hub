import { Injectable, inject } from '@angular/core';
import { dataOf } from '../../core/api/api-response';
import { Api } from '../../core/api/generated/api';
import {
  completeTodoItem,
  createTodoItem,
  deleteTodoItem,
  listTodoItems,
} from '../../core/api/generated/functions';
import { PagedResultOfTodoItemDto } from '../../core/api/generated/models/paged-result-of-todo-item-dto';
import { TodoItemDto } from '../../core/api/generated/models/todo-item-dto';

/**
 * Feature-facing wrapper over the generated client (core/api/generated, never edited by hand).
 * Unwraps `{ success, message, data }` to data. Errors arrive as ApiError
 * (see core/errors/error.interceptor.ts).
 */
@Injectable({ providedIn: 'root' })
export class TodoItemsService {
  private readonly api = inject(Api);

  list(page: number, pageSize = 20): Promise<PagedResultOfTodoItemDto> {
    return this.api.invoke(listTodoItems, { Page: page, PageSize: pageSize }).then(dataOf);
  }

  create(title: string): Promise<TodoItemDto> {
    return this.api.invoke(createTodoItem, { body: { title } }).then(dataOf);
  }

  complete(id: string): Promise<TodoItemDto> {
    return this.api.invoke(completeTodoItem, { id }).then(dataOf);
  }

  async delete(id: string): Promise<void> {
    await this.api.invoke(deleteTodoItem, { id });
  }
}
