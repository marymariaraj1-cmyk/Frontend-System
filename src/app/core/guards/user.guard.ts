import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';

import { AuthService } from '../services/auth.service';

/**
 * Every business screen is USER-only. ADMIN is sent to Client Master, and a
 * USER with GROUP_ID = 0 is sent to the "not assigned" screen (R9).
 */
export const userGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.user();

  if (!user) {
    return router.createUrlTree(['/login']);
  }
  if (user.role === 'ROLE_ADMIN') {
    return router.createUrlTree(['/clients']);
  }
  if (user.groupId == null || user.groupId <= 0) {
    return router.createUrlTree(['/unassigned']);
  }
  return true;
};
