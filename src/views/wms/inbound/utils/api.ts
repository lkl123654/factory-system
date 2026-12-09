import { http } from "@/utils/http";
import type {
  ApiResult,
  InboundDoc,
  InboundForm,
  InboundStatus,
  InboundType,
  PageResult
} from "./types";

export const getInboundList = (params: {
  keyword?: string;
  type?: InboundType | "";
  status?: InboundStatus | "";
  currentPage?: number;
  pageSize?: number;
}) =>
  http.request<ApiResult<PageResult<InboundDoc>>>("get", "/wms/inbound/list", {
    params
  });

export const getInboundDetail = (id: number) =>
  http.request<ApiResult<InboundDoc>>("get", "/wms/inbound/detail", {
    params: { id }
  });

export const saveInbound = (data: InboundForm) =>
  http.request<ApiResult<null>>("post", "/wms/inbound/save", { data });

/** 草稿 → 待检 */
export const submitInbound = (id: number) =>
  http.request<ApiResult<null>>("post", "/wms/inbound/submit", {
    data: { id }
  });

/** 待检 → 已入库（质检确认，同时写入库存台账） */
export const auditInbound = (id: number) =>
  http.request<ApiResult<null>>("post", "/wms/inbound/audit", {
    data: { id }
  });

export const deleteInbound = (id: number) =>
  http.request<ApiResult<null>>("post", "/wms/inbound/delete", {
    data: { id }
  });
