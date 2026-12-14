import { http } from "@/utils/http";
import type { ApiResult, ProductionReport } from "./types";

export function getProductionReport(params: {
  month?: string;
  machine?: string;
}) {
  return http.request<ApiResult<ProductionReport>>(
    "get",
    "/mes/reports/production",
    { params }
  );
}
