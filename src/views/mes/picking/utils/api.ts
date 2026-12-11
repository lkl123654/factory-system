import { http } from "@/utils/http";
import type {
  ApiResult,
  PageResult,
  PickingForm,
  PickingRow,
  StockOption
} from "./types";

export interface PickingQuery {
  keyword?: string;
  status?: string;
  workshop?: string;
  currentPage?: number;
  pageSize?: number;
}

export const getPickingList = (params: PickingQuery) =>
  http.request<ApiResult<PageResult<PickingRow>>>("get", "/mes/picking/list", {
    params
  });

export const getPickingDetail = (id: number) =>
  http.request<ApiResult<PickingRow>>("get", "/mes/picking/detail", {
    params: { id }
  });

export const getPickingStockOptions = (params?: {
  warehouse?: string;
  keyword?: string;
}) =>
  http.request<ApiResult<StockOption[]>>("get", "/mes/picking/stock-options", {
    params
  });

export const savePicking = (data: Partial<PickingForm>) =>
  http.request<ApiResult<{ id: number }>>("post", "/mes/picking/save", {
    data
  });

export const submitPicking = (id: number) =>
  http.request<ApiResult<null>>("post", "/mes/picking/submit", {
    data: { id }
  });

export const issuePicking = (id: number, operator?: string) =>
  http.request<ApiResult<null>>("post", "/mes/picking/issue", {
    data: { id, operator }
  });

export const deletePicking = (id: number) =>
  http.request<ApiResult<null>>("post", "/mes/picking/delete", {
    data: { id }
  });
