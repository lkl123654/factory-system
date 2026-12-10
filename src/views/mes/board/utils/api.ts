import { http } from "@/utils/http";
import type { ApiResult, BoardSummary } from "./types";

/** 车间大屏聚合数据：工单、报工、机台一次取回 */
export const getBoardSummary = () => {
  return http.request<ApiResult<BoardSummary>>("get", "/mes/board/summary");
};
