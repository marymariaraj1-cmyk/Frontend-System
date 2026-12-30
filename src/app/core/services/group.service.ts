import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../models/api-response';
import { Group } from '../models/group';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class GroupService {
  private readonly api = inject(ApiService);

  getGroups(): Observable<ApiResponse<Group[]>> {
    return this.api.get<Group[]>('/groups/list');
  }

  saveGroup(group: Group): Observable<ApiResponse<Group>> {
    return this.api.post<Group>('/groups/save', group);
  }
}
