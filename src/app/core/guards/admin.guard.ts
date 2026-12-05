import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';

import { AuthService } from '../services/auth.service';

/** Client Master and Group Master are ADMIN-only screens. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.user()?.role === 'ROLE_ADMIN') {
    return true;
  }
  return router.createUrlTree([auth.user() ? '/dashboard' : '/login']);
};
