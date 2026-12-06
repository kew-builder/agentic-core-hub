import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign in',
    loadComponent: () => import('./features/login/login-page').then((m) => m.LoginPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadChildren: () =>
      import('./features/todo-items/todo-items.routes').then((m) => m.todoItemsRoutes),
  },
  { path: '**', redirectTo: '' },
];
