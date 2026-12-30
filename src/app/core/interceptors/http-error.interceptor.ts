import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { AuthService } from '../services/auth.service';

const UNASSIGNED_FRAGMENT = 'not assigned to a group';

export const httpErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        auth.clear();
        if (!router.url.startsWith('/login')) {
          router.navigate(['/login']);
        }
      } else if (
        error.status === 403 &&
        typeof error.error?.message === 'string' &&
        error.error.message.includes(UNASSIGNED_FRAGMENT)
      ) {
        const user = auth.user();
        if (user) {
          auth.user.set({ ...user, groupId: 0 });
        }
        if (!router.url.startsWith('/unassigned')) {
          router.navigate(['/unassigned']);
        }
      }
      return throwError(() => error);
    }),
  );
};
