import { http } from "@/utils/http";
import type {
  ApiResult,
  OutboundDoc,
  OutboundForm,
  PageResult,
  StockOption
} from "./types";

export const getOutboundList = (params?: object) =>
  http.request<ApiResult<PageResult<OutboundDoc>>>(
    "get",
    "/wms/outbound/list",
    {
      params
    }
  );

export const getOutboundDetail = (id: number) =>
  http.request<ApiResult<OutboundDoc>>("get", "/wms/outbound/detail", {
    params: { id }
  });

export const saveOutbound = (data: OutboundForm) =>
  http.request<ApiResult<null>>("post", "/wms/outbound/save", { data });

export const submitOutbound = (id: number) =>
  http.request<ApiResult<null>>("post", "/wms/outbound/submit", {
    data: { id }
  });

export const auditOutbound = (id: number, operator?: string) =>
  http.request<ApiResult<null>>("post", "/wms/outbound/audit", {
    data: { id, operator }
  });

export const deleteOutbound = (id: number) =>
  http.request<ApiResult<null>>("post", "/wms/outbound/delete", {
    data: { id }
  });

/** 出库时可选的有库存批次 */
export const getStockOptions = (warehouse?: string) =>
  http.request<ApiResult<StockOption[]>>("get", "/wms/outbound/stock-options", {
    params: { warehouse }
  });
