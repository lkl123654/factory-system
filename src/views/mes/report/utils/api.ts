import { http } from "@/utils/http";
import type {
  ApiResult,
  PageResult,
  ReportForm,
  ReportRow,
  ReportStats,
  ShiftKey
} from "./types";

/** 报工记录分页查询 */
export const getReportList = (params: {
  keyword?: string;
  shift?: ShiftKey | "";
  machine?: string;
  currentPage?: number;
  pageSize?: number;
}) =>
  http.request<ApiResult<PageResult<ReportRow>>>("get", "/mes/report/list", {
    params
  });

/** 顶部统计 */
export const getReportStats = () =>
  http.request<ApiResult<ReportStats>>("get", "/mes/report/stats");

/** 报工登记 */
export const saveReport = (data: ReportForm) =>
  http.request<ApiResult<null>>("post", "/mes/report/save", { data });

/** 删除报工记录 */
export const deleteReport = (id: number) =>
  http.request<ApiResult<null>>("post", "/mes/report/delete", {
    data: { id }
  });
