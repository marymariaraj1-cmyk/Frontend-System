import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

import { ApiResponse } from '../models/api-response';
import {
  PrintCustomization,
  PrintCustomizationRequest,
} from '../models/print-customization';
import { ApiService } from './api.service';
import { PaperSizeService } from './paper-size.service';
import { PrintHeaderService } from './print-header.service';

@Injectable({ providedIn: 'root' })
export class PrintCustomizationService {
  private readonly api = inject(ApiService);
  private readonly printHeader = inject(PrintHeaderService);
  private readonly paperSize = inject(PaperSizeService);
  private readonly configSignal = signal<PrintCustomization | null>(null);
  private loaded = false;

  readonly config = this.configSignal.asReadonly();

  get(): Observable<ApiResponse<PrintCustomization>> {
    return this.api.get<PrintCustomization>('/print-customization');
  }

  save(request: PrintCustomizationRequest): Observable<ApiResponse<PrintCustomization>> {
    return this.api.post<PrintCustomization>('/print-customization/save', request).pipe(
      tap((response) => {
        if (response?.success) {
          // Backend already evicted its group entry; drop the browser copy too.
          this.printHeader.refresh();
        }
      }),
    );
  }

  /** Cache the current client+group configuration for other screens. */
  load(force = false): void {
    if (this.loaded && !force) {
      return;
    }
    this.loaded = true;
    this.get().subscribe({
      next: (res) => {
        if (res?.success) {
          this.configSignal.set(res.data ?? null);
          this.paperSize.setSize(res.data?.paperSize);
        }
      },
      error: () => {
        this.loaded = false;
      },
    });
  }

  set(config: PrintCustomization | null): void {
    this.loaded = true;
    this.configSignal.set(config);
    this.paperSize.setSize(config?.paperSize);
  }
}
