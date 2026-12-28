import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent)
  },
  {
    path: 'auth/login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'auth/register',
    loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent)
  },
  {
    path: 'menu',
    loadComponent: () => import('./features/menu/menu.component').then(m => m.MenuComponent)
  },
  {
    path: 'cart',
    loadComponent: () => import('./features/cart/cart.component').then(m => m.CartComponent),
    canActivate: [authGuard]
  },
  {
    path: 'booking/:restaurantId',
    loadComponent: () => import('./features/booking/booking.component').then(m => m.BookingComponent),
    canActivate: [authGuard]
  },
  {
    path: 'dashboard/customer',
    loadComponent: () => import('./features/customer-dashboard/customer-dashboard.component').then(m => m.CustomerDashboardComponent),
    canActivate: [authGuard, roleGuard],
    data: { expectedRoles: ['customer'] }
  },
  {
    path: 'dashboard/restaurant',
    loadComponent: () => import('./features/vendor-dashboard/vendor-dashboard.component').then(m => m.VendorDashboardComponent),
    canActivate: [authGuard, roleGuard],
    data: { expectedRoles: ['restaurant'] }
  },
  {
    path: 'dashboard/admin',
    loadComponent: () => import('./features/admin-dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent),
    canActivate: [authGuard, roleGuard],
    data: { expectedRoles: ['admin'] }
  },
  {
    path: '**',
    redirectTo: ''
  }
];
