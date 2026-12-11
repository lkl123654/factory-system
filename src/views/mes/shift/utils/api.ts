import { http } from "@/utils/http";
import type { ApiResult, PageResult, ShiftForm, ShiftRow } from "./types";

export interface ShiftQuery {
  keyword?: string;
  status?: string;
  shiftKey?: string;
  currentPage?: number;
  pageSize?: number;
}

export const getShiftList = (params: ShiftQuery) =>
  http.request<ApiResult<PageResult<ShiftRow>>>("get", "/mes/shift/list", {
    params
  });

export const getShiftDetail = (id: number) =>
  http.request<ApiResult<ShiftRow>>("get", "/mes/shift/detail", {
    params: { id }
  });

export const saveShift = (data: Partial<ShiftForm>) =>
  http.request<ApiResult<{ id: number }>>("post", "/mes/shift/save", { data });

export const submitShift = (id: number) =>
  http.request<ApiResult<null>>("post", "/mes/shift/submit", {
    data: { id }
  });

export const deleteShift = (id: number) =>
  http.request<ApiResult<null>>("post", "/mes/shift/delete", {
    data: { id }
  });
