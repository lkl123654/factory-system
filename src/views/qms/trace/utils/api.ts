import { http } from "@/utils/http";
import type { ApiResult, TraceResult } from "./types";

/** 质量追溯：批次号 / 物料编码 / 单据号 反查整条链路 */
export function queryTrace(keyword: string) {
  return http.request<ApiResult<TraceResult>>("get", "/qms/trace/query", {
    params: { keyword }
  });
}
