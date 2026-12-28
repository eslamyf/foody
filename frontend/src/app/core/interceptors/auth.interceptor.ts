import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError, switchMap } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const token = authService.getToken();

  // Enforce credentials (cookies) for CORS requests
  let authReq = req.clone({
    withCredentials: true
  });

  // Attach bearer token if it exists in local storage
  if (token) {
    authReq = authReq.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
  }

  // Intercept the response stream and catch global error states (such as 401 Unauthorized)
  return next(authReq).pipe(
    catchError((error: any) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        // Prevent infinite loop if the error is from the refresh endpoint itself
        if (/\/api\/auth\/(refresh|login|register|logout|verify-otp|resend-otp)/.test(req.url)) {
          console.warn('Session expired or invalid refresh token. Logging out...');
          authService.logout();
          router.navigate(['/auth/login']);
          return throwError(() => error);
        }

        console.info('Access token expired. Attempting silent token rotation...');
        return authService.refreshToken().pipe(
          switchMap((res: any) => {
            if (res && res.success && res.token) {
              console.info('Token rotation successful. Retrying original request.');
              const retryReq = req.clone({
                withCredentials: true,
                setHeaders: {
                  Authorization: `Bearer ${res.token}`
                }
              });
              return next(retryReq);
            }
            authService.logout();
            router.navigate(['/auth/login']);
            return throwError(() => new Error('Silent token rotation failed'));
          }),
          catchError((refreshErr) => {
            console.warn('Silent token rotation failed. Logging out...');
            authService.logout();
            router.navigate(['/auth/login']);
            return throwError(() => refreshErr);
          })
        );
      }
      return throwError(() => error);
    })
  );
};
