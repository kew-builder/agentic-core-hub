import { Routes } from '@angular/router';
import { autoLoginPartialRoutesGuard } from 'angular-auth-oidc-client';

export const routes: Routes = [
  {
    path: '',
    // Signed-out users are sent to the identity provider's login page and back here.
    canActivate: [autoLoginPartialRoutesGuard],
    loadChildren: () =>
      import('./features/todo-items/todo-items.routes').then((m) => m.todoItemsRoutes),
  },
  { path: '**', redirectTo: '' },
];
