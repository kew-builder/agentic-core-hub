import { Injectable, inject } from '@angular/core';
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
 * Errors arrive as ApiError (see core/errors/error.interceptor.ts).
 */
@Injectable({ providedIn: 'root' })
export class TodoItemsService {
  private readonly api = inject(Api);

  list(page: number, pageSize = 20): Promise<PagedResultOfTodoItemDto> {
    return this.api.invoke(listTodoItems, { Page: page, PageSize: pageSize });
  }

  create(title: string): Promise<TodoItemDto> {
    return this.api.invoke(createTodoItem, { body: { title } });
  }

  complete(id: string): Promise<TodoItemDto> {
    return this.api.invoke(completeTodoItem, { id });
  }

  delete(id: string): Promise<void> {
    return this.api.invoke(deleteTodoItem, { id });
  }
}
