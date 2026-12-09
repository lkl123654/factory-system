import { http } from "@/utils/http";
import type {
  ApiResult,
  PageResult,
  StockMove,
  StockRow,
  StockStats
} from "./types";

export const getStockList = (params?: object) =>
  http.request<ApiResult<PageResult<StockRow>>>("get", "/wms/stock/list", {
    params
  });

export const getStockStats = () =>
  http.request<ApiResult<StockStats>>("get", "/wms/stock/stats");

export const getStockMoves = (params: {
  materialCode: string;
  batchNo?: string;
  warehouse?: string;
}) =>
  http.request<ApiResult<StockMove[]>>("get", "/wms/stock/moves", { params });
