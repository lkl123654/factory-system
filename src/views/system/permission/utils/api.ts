import { http } from "@/utils/http";
import type {
  ApiResult,
  PageResult,
  PermGroup,
  SysRole,
  SysRoleForm
} from "./types";

export const getRoleList = (params?: object) =>
  http.request<ApiResult<PageResult<SysRole>>>("get", "/sys/role/list", {
    params
  });

export const getPermissionCatalog = () =>
  http.request<ApiResult<PermGroup[]>>("get", "/sys/role/permission-catalog");

export const saveRole = (data: SysRoleForm) =>
  http.request<ApiResult<null>>("post", "/sys/role/save", { data });

export const deleteRole = (id: number) =>
  http.request<ApiResult<null>>("post", "/sys/role/delete", { data: { id } });
