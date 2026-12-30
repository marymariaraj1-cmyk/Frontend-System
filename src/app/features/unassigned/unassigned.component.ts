import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';

import { I18nPipe } from '../../core/pipes/i18n.pipe';
import { AuthService } from '../../core/services/auth.service';
import { I18nService, Language } from '../../core/services/i18n.service';

@Component({
  selector: 'app-unassigned',
  standalone: true,
  imports: [I18nPipe],
  templateUrl: './unassigned.component.html',
  styleUrl: './unassigned.component.css',
})
export class UnassignedComponent implements OnInit {
  protected readonly i18n = inject(I18nService);

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  ngOnInit(): void {
    const user = this.auth.user();
    if (!user) {
      this.router.navigate(['/login']);
      return;
    }
    if (user.role === 'ROLE_ADMIN') {
      this.router.navigate(['/clients']);
      return;
    }
    if (user.groupId != null && user.groupId > 0) {
      this.router.navigate(['/dashboard']);
    }
  }

  protected switchLang(lang: Language): void {
    this.i18n.switchLang(lang);
  }

  protected logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
