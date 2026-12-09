export interface SysUser {
  id: number;
  username: string;
  nickname: string;
  phone: string;
  dept: string;
  roles: string[];
  roleNames: string;
  enabled: boolean;
  createdAt: string;
  permissionCount: number;
}

export interface SysUserForm {
  id?: number;
  username: string;
  nickname: string;
  password?: string;
  phone: string;
  dept: string;
  roles: string[];
  enabled: boolean;
}

export interface RoleOption {
  value: string;
  label: string;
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
