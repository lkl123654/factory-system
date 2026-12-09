import { http } from "@/utils/http";
import type {
  ApiResult,
  PageResult,
  RoleOption,
  SysUser,
  SysUserForm
} from "./types";

export const getUserList = (params?: object) =>
  http.request<ApiResult<PageResult<SysUser>>>("get", "/sys/user/list", {
    params
  });

export const getRoleOptions = () =>
  http.request<ApiResult<RoleOption[]>>("get", "/sys/user/role-options");

export const saveUser = (data: SysUserForm) =>
  http.request<ApiResult<null>>("post", "/sys/user/save", { data });

export const deleteUser = (id: number) =>
  http.request<ApiResult<null>>("post", "/sys/user/delete", { data: { id } });

export const toggleUser = (id: number, enabled: boolean) =>
  http.request<ApiResult<null>>("post", "/sys/user/toggle", {
    data: { id, enabled }
  });

export const resetPassword = (id: number, password: string) =>
  http.request<ApiResult<null>>("post", "/sys/user/reset-password", {
    data: { id, password }
  });
