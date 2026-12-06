import { Routes } from '@angular/router';
import { TodoItemsPage } from './todo-items-page';

export const todoItemsRoutes: Routes = [
  { path: '', component: TodoItemsPage, title: 'Todo items' },
];
