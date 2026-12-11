import { http } from "@/utils/http";
import type {
  ApiResult,
  AttStats,
  DeviceRow,
  EmployeeRow,
  IntegrationInfo,
  LiveSummary,
  PageResult,
  PunchRow
} from "./types";

export const getLive = () =>
  http.request<ApiResult<LiveSummary>>("get", "/attendance/live");

export const getStats = () =>
  http.request<ApiResult<AttStats>>("get", "/attendance/stats");

export const getRecords = (params: {
  date?: string;
  dept?: string;
  keyword?: string;
  status?: string;
  currentPage?: number;
  pageSize?: number;
}) =>
  http.request<ApiResult<PageResult<PunchRow>>>(
    "get",
    "/attendance/record/list",
    { params }
  );

export const fixRecord = (data: {
  empCode: string;
  date: string;
  time: string;
  type: "in" | "out";
  remark?: string;
}) => http.request<ApiResult<null>>("post", "/attendance/record/fix", { data });

export const importRecords = (data: { deviceSn: string; csv: string }) =>
  http.request<ApiResult<{ count: number; parsed: number }>>(
    "post",
    "/attendance/record/import",
    { data }
  );

export const getEmployees = (params: {
  keyword?: string;
  dept?: string;
  currentPage?: number;
  pageSize?: number;
}) =>
  http.request<ApiResult<PageResult<EmployeeRow> & { depts: string[] }>>(
    "get",
    "/attendance/employee/list",
    { params }
  );

export const saveEmployee = (data: Record<string, unknown>) =>
  http.request<ApiResult<EmployeeRow>>("post", "/attendance/employee/save", {
    data
  });

export const toggleEmployee = (empCode: string) =>
  http.request<ApiResult<EmployeeRow>>("post", "/attendance/employee/toggle", {
    data: { empCode }
  });

export const getDevices = () =>
  http.request<ApiResult<{ list: DeviceRow[]; total: number }>>(
    "get",
    "/attendance/device/list"
  );

export const saveDevice = (data: Record<string, unknown>) =>
  http.request<ApiResult<DeviceRow>>("post", "/attendance/device/save", {
    data
  });

export const deleteDevice = (id: number) =>
  http.request<ApiResult<null>>("post", "/attendance/device/delete", {
    data: { id }
  });

export const syncDevice = (id: number) =>
  http.request<ApiResult<{ count: number }>>(
    "post",
    "/attendance/device/sync",
    {
      data: { id }
    }
  );

export const getIntegration = () =>
  http.request<ApiResult<IntegrationInfo>>("get", "/attendance/integration");
