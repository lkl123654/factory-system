import { http } from "@/utils/http";
import type {
  ApiResult,
  PageResult,
  StockTakeDoc,
  StockTakeForm,
  StockTakeRow
} from "./types";

export function getStockTakeList(params: {
  keyword?: string;
  status?: string;
  warehouse?: string;
  currentPage?: number;
  pageSize?: number;
}) {
  return http.request<ApiResult<PageResult<StockTakeRow>>>(
    "get",
    "/wms/stocktake/list",
    { params }
  );
}

export function getStockTakeDetail(id: number | string) {
  return http.request<ApiResult<StockTakeDoc>>("get", "/wms/stocktake/detail", {
    params: { id }
  });
}

export function saveStockTake(data: StockTakeForm & { items?: any[] }) {
  return http.request<ApiResult<StockTakeDoc>>("post", "/wms/stocktake/save", {
    data
  });
}

export function submitStockTake(id: number | string) {
  return http.request<ApiResult<StockTakeDoc>>(
    "post",
    "/wms/stocktake/submit",
    { data: { id } }
  );
}

export function auditStockTake(id: number | string, auditor?: string) {
  return http.request<ApiResult<StockTakeDoc>>("post", "/wms/stocktake/audit", {
    data: { id, auditor }
  });
}

export function deleteStockTake(id: number | string) {
  return http.request<ApiResult<null>>("post", "/wms/stocktake/delete", {
    data: { id }
  });
}
