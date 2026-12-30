export interface Client {
  clientId?: number;
  groupId?: number | null;
  groupName?: string | null;
  clientUsername: string;
  clientPassword?: string;
  clientShopName: string;
  clientShopAddress?: string;
  clientContactNo?: string;
  clientMailId?: string;
}

export function emptyClient(): Client {
  return {
    groupId: null,
    clientUsername: '',
    clientPassword: '',
    clientShopName: '',
    clientShopAddress: '',
    clientContactNo: '',
    clientMailId: '',
  };
}
