import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { DataTableComponent, DataTableColumn } from '../../core/components/data-table/data-table.component';
import { Group, emptyGroup } from '../../core/models/group';
import { I18nPipe } from '../../core/pipes/i18n.pipe';
import { GroupService } from '../../core/services/group.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { extractErrorMessage } from '../../core/utils/http-error.util';

@Component({
  selector: 'app-groups',
  standalone: true,
  imports: [FormsModule, I18nPipe, DataTableComponent, DatePipe],
  templateUrl: './groups.html',
  styleUrl: './groups.css',
})
export class GroupsComponent implements OnInit {
  private readonly groupService = inject(GroupService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);

  protected readonly rows = signal<Group[]>([]);
  protected readonly showForm = signal(false);
  protected readonly submitting = signal(false);

  protected readonly columns: DataTableColumn[] = [
    {
      key: 'sno',
      header: 'group.sno',
      type: 'text',
      align: 'center',
      width: '50px',
      sortable: false,
      filterable: false,
    },
    {
      key: 'groupName',
      header: 'group.name',
      type: 'text',
    },
    {
      key: 'createdDate',
      header: 'group.created.date',
      type: 'date',
    },
    {
      key: 'actions',
      header: 'group.actions',
      type: 'text',
      align: 'center',
      width: '100px',
      sortable: false,
      filterable: false,
    },
  ];

  protected form: Group = emptyGroup();
  protected editing = false;

  protected initials(name: string): string {
    return (name || '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join('')
      .toUpperCase() || '?';
  }

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.groupService.getGroups().subscribe({
      next: (response) => {
        if (response.success) {
          this.rows.set(response.data);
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
    this.form = emptyGroup();
  }

  protected startEdit(row: Group): void {
    this.editing = true;
    this.showForm.set(true);
    this.form = { ...row };
  }

  protected cancel(): void {
    this.showForm.set(false);
  }

  protected submit(): void {
    if (this.submitting()) {
      return;
    }
    const name = (this.form.groupName ?? '').trim();
    if (!name) {
      this.toast.error(this.i18n.translate('group.name.required'));
      return;
    }
    if (name.length > 100) {
      this.toast.error(this.i18n.translate('group.name.max'));
      return;
    }
    const duplicate = this.rows().some(
      (group) =>
        group.groupId !== this.form.groupId &&
        (group.groupName ?? '').trim().toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      this.toast.error(this.i18n.translate('group.name.exists'));
      return;
    }

    this.submitting.set(true);
    this.groupService.saveGroup({ ...this.form, groupName: name }).subscribe({
      next: (response) => {
        this.submitting.set(false);
        if (response.success) {
          this.toast.success(this.i18n.translate('group.saved'));
          this.showForm.set(false);
          this.form = emptyGroup();
          this.load();
        } else {
          this.toast.error(response.message);
        }
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        this.toast.error(extractErrorMessage(err, this.i18n.translate('group.save.failed')));
      },
    });
  }
}
