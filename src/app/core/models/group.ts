export interface Group {
  groupId?: number;
  groupName: string;
  createdDate?: string;
  updatedDate?: string;
}

export function emptyGroup(): Group {
  return {
    groupName: '',
  };
}
