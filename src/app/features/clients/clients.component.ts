import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { DataTableComponent, DataTableColumn } from '../../core/components/data-table/data-table.component';
import { Client, emptyClient } from '../../core/models/client';
import { Group } from '../../core/models/group';
import { I18nPipe } from '../../core/pipes/i18n.pipe';
import { ClientService } from '../../core/services/client.service';
import { GroupService } from '../../core/services/group.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { extractErrorMessage } from '../../core/utils/http-error.util';

@Component({
  selector: 'app-clients',
  standalone: true,
  imports: [FormsModule, I18nPipe, DataTableComponent],
  templateUrl: './clients.html',
  styleUrl: './clients.css',
})
export class ClientsComponent implements OnInit {
  private readonly clientService = inject(ClientService);
  private readonly groupService = inject(GroupService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);

  protected readonly rows = signal<Client[]>([]);
  protected readonly groups = signal<Group[]>([]);
  protected readonly showForm = signal(false);

  protected readonly columns: DataTableColumn[] = [
    {
      key: 'sno',
      header: 'client.sno',
      type: 'text',
      align: 'center',
      width: '50px',
      sortable: false,
      filterable: false,
    },
    {
      key: 'clientUsername',
      header: 'client.username',
      type: 'text',
    },
    {
      key: 'clientShopName',
      header: 'client.shop.name',
      type: 'text',
    },
    {
      key: 'groupName',
      header: 'client.group',
      type: 'text',
    },
    {
      key: 'clientContactNo',
      header: 'client.contact',
      type: 'text',
    },
    {
      key: 'clientMailId',
      header: 'client.mail',
      type: 'text',
    },
    {
      key: 'actions',
      header: 'client.actions',
      type: 'text',
      align: 'center',
      width: '100px',
      sortable: false,
      filterable: false,
    },
  ];
  protected initials(name: string): string {
    return (name || '').trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase() || '?';
  }

  protected form = emptyClient();
  protected editing = false;
  protected submitting = false;

  ngOnInit(): void {
    this.load();
    this.loadGroups();
  }

  private load(): void {
    this.clientService.getClients().subscribe({
      next: (response) => {
        if (response.success) {
          this.rows.set(response.data);
        } else {
          this.toast.error(response.message);
        }
      },
      error: () => this.toast.error(this.i18n.translate('common.load.failed')),
    });
  }

  private loadGroups(): void {
    this.groupService.getGroups().subscribe({
      next: (response) => {
        if (response.success) {
          this.groups.set(response.data);
        } else {
          this.toast.error(response.message);
        }
      },
      error: () => this.toast.error(this.i18n.translate('group.load.failed')),
    });
  }

  protected startAdd(): void {
    this.editing = false;
    this.showForm.set(true);
    this.form = emptyClient();
  }

  protected startEdit(row: Client): void {
    this.editing = true;
    this.showForm.set(true);
    this.form = { ...row, clientPassword: '' };
  }

  protected cancel(): void {
    this.showForm.set(false);
  }

  protected isAdminAccount(): boolean {
    return (this.form.clientUsername ?? '').trim().toLowerCase() === 'admin';
  }

  protected submit(): void {
    if (this.submitting) {
      return;
    }
    if (!this.form.clientUsername?.trim()) {
      this.toast.error(this.i18n.translate('client.username.required'));
      return;
    }
    if (!this.form.clientShopName?.trim()) {
      this.toast.error(this.i18n.translate('client.shopname.required'));
      return;
    }
    if (!this.isAdminAccount() && (this.form.groupId == null || this.form.groupId <= 0)) {
      this.toast.error(this.i18n.translate('client.group.required'));
      return;
    }
    if (!this.editing && !this.form.clientPassword) {
      this.toast.error(this.i18n.translate('client.password.required'));
      return;
    }
    this.submitting = true;
    const payload = { ...this.form };
    if (this.isAdminAccount()) {
      payload.groupId = null;
    }
    this.clientService.saveClient(payload).subscribe({
      next: (response) => {
        this.submitting = false;
        if (response.success) {
          this.toast.success(response.message);
          this.showForm.set(false);
          this.form = emptyClient();
          this.load();
        } else {
          this.toast.error(response.message);
        }
      },
      error: (err: unknown) => {
        this.submitting = false;
        this.toast.error(extractErrorMessage(err, this.i18n.translate('common.save.failed')));
      },
    });
  }
}
