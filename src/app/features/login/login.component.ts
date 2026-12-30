import { Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize, timeout } from 'rxjs';

import { I18nPipe } from '../../core/pipes/i18n.pipe';
import { AuthService } from '../../core/services/auth.service';
import { I18nService, Language } from '../../core/services/i18n.service';
import { PrintHeaderService } from '../../core/services/print-header.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, I18nPipe],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class LoginComponent {
  protected readonly i18n = inject(I18nService);

  private readonly auth = inject(AuthService);
  private readonly printHeader = inject(PrintHeaderService);
  private readonly router = inject(Router);

  protected username = '';
  protected password = '';
  protected readonly error = signal('');
  protected readonly submitting = signal(false);

  @ViewChild('usernameInput') private usernameInput?: ElementRef<HTMLInputElement>;
  @ViewChild('passwordInput') private passwordInput?: ElementRef<HTMLInputElement>;

  protected switchLang(lang: Language): void {
    this.i18n.switchLang(lang);
  }

  protected onSubmit(): void {
    if (this.submitting()) {
      return;
    }

    // Chrome autofill can fill the DOM without updating the ngModel value, so
    // fall back to the native input value captured at submit time.
    const username = (this.username || this.usernameInput?.nativeElement.value || '').trim();
    const password = this.password || this.passwordInput?.nativeElement.value || '';
    this.username = username;
    this.password = password;

    if (!username || !password) {
      this.error.set(this.i18n.translate('login.required'));
      return;
    }

    this.submitting.set(true);
    this.error.set('');
    this.auth
      .login(username, password)
      .pipe(
        timeout(5_000),
        finalize(() => {
          this.submitting.set(false);
        }),
      )
      .subscribe({
        next: (response) => {
          if (response.success) {
            // A new session may belong to another group; never reuse an old header.
            this.printHeader.refresh();
            const user = response.data;
            if (user.role === 'ROLE_ADMIN') {
              this.router.navigate(['/clients']);
            } else if (user.groupId == null || user.groupId <= 0) {
              this.router.navigate(['/unassigned']);
            } else {
              this.router.navigate(['/dashboard']);
            }
          } else {
            this.error.set(this.i18n.translate('login.error'));
          }
        },
        error: (err: unknown) => {
          this.error.set(this.loginErrorMessage(err));
        },
      });
  }

  private loginErrorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse && err.status === 401) {
      return this.i18n.translate('login.error');
    }
    return this.i18n.translate('login.error.unavailable');
  }
}
