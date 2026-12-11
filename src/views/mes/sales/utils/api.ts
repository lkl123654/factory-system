import { http } from "@/utils/http";
import type {
  ApiResult,
  PageResult,
  SalesForm,
  SalesOrder,
  SalesStats
} from "./types";

export interface SalesQuery {
  keyword?: string;
  status?: string;
  currentPage?: number;
  pageSize?: number;
}

export const getSalesList = (params: SalesQuery) =>
  http.request<ApiResult<PageResult<SalesOrder>>>("get", "/mes/sales/list", {
    params
  });

export const getSalesStats = () =>
  http.request<ApiResult<SalesStats>>("get", "/mes/sales/stats");

export const getSalesDetail = (id: number) =>
  http.request<ApiResult<SalesOrder>>("get", "/mes/sales/detail", {
    params: { id }
  });

export const saveSalesOrder = (data: SalesForm) =>
  http.request<ApiResult<SalesOrder>>("post", "/mes/sales/save", { data });

export const confirmSalesOrder = (id: number) =>
  http.request<ApiResult<unknown>>("post", "/mes/sales/confirm", {
    data: { id }
  });

export const salesToWorkOrder = (id: number, itemIndex: number) =>
  http.request<ApiResult<{ workOrderNo: string }>>(
    "post",
    "/mes/sales/to-workorder",
    { data: { id, itemIndex } }
  );

export const voidSalesOrder = (id: number) =>
  http.request<ApiResult<unknown>>("post", "/mes/sales/void", { data: { id } });

export const deleteSalesOrder = (id: number) =>
  http.request<ApiResult<unknown>>("post", "/mes/sales/delete", {
    data: { id }
  });
