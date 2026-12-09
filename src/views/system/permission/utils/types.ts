export interface PermItem {
  code: string;
  label: string;
}

export interface PermGroup {
  group: string;
  items: PermItem[];
}

export interface SysRole {
  id: number;
  key: string;
  name: string;
  description: string;
  permissions: string[];
  builtin: boolean;
  createdAt: string;
  userCount: number;
  permissionCount: number | string;
}

export interface SysRoleForm {
  id?: number;
  key: string;
  name: string;
  description: string;
  permissions: string[];
}

export interface ApiResult<T> {
  code: number;
  message: string;
  data: T;
}

export interface PageResult<T> {
  list: T[];
  total: number;
  pageSize: number;
  currentPage: number;
}
