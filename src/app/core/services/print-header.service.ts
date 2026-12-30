import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, shareReplay } from 'rxjs';

import { PrintHeader, EMPTY_PRINT_HEADER } from '../models/print-header';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { PaperSizeService } from './paper-size.service';

/**
 * Loads the print header once per GROUP_ID and keeps it in memory.
 *
 * <p>The cache is keyed by the group from the current session, so switching
 * groups can never return another group's header. {@link #refresh()} is called
 * after the Print Customization screen saves, after login, and after any group
 * change; the next print then reloads from the backend once.</p>
 */
@Injectable({ providedIn: 'root' })
export class PrintHeaderService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly paperSize = inject(PaperSizeService);

  /** groupId -> shared in-flight/completed request (shareReplay(1)). */
  private readonly cache = new Map<number, Observable<PrintHeader>>();
  private currentGroupId: number | null = null;

  /** Header for the current session group. Never throws to the print path. */
  load(force = false): Observable<PrintHeader> {
    const groupId = this.auth.user()?.groupId ?? null;
    // Group switch: never keep entries from the previous session scope.
    if (groupId !== this.currentGroupId) {
      this.cache.clear();
      this.currentGroupId = groupId;
    }
    if (groupId == null || groupId <= 0) {
      return of(EMPTY_PRINT_HEADER);
    }
    if (force) {
      this.cache.delete(groupId);
    }
    const cached = this.cache.get(groupId);
    if (cached) {
      return cached;
    }

    const request$ = this.api.get<PrintHeader>('/print-header').pipe(
      map((response) => {
        const header = response?.success && response.data ? response.data : EMPTY_PRINT_HEADER;
        // The group's saved paper width travels with the header, so the print
        // path is sized correctly even before the customization screen is opened.
        this.paperSize.setSize(header.paperSize);
        return header;
      }),
      catchError(() => {
        // A failed load must not be cached as a permanent empty header.
        if (this.cache.get(groupId) === request$) {
          this.cache.delete(groupId);
        }
        return of(EMPTY_PRINT_HEADER);
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.cache.set(groupId, request$);
    return request$;
  }

  /**
   * Forget every cached group. Called after the customization save, on login,
   * and when the session's group changes. The old group's entry is dropped too,
   * so a different account cannot read it later.
   */
  refresh(): void {
    this.cache.clear();
  }
}
