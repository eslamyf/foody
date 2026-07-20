import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

export const roleGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const expectedRoles = route.data['expectedRoles'] as Array<string>;
  const userRole = authService.getUserRole();

  if (authService.isLoggedIn() && expectedRoles && expectedRoles.includes(userRole || '')) {
    return true;
  }

  // Unauthorized, redirect to home
  router.navigate(['/']);
  return false;
};
