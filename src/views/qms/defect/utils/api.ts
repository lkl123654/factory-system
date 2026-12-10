import { http } from "@/utils/http";
import type {
  ApiResult,
  DefectForm,
  DefectRow,
  DefectStats,
  PageResult
} from "./types";

export function getDefectList(params: {
  keyword?: string;
  status?: string;
  process?: string;
  currentPage?: number;
  pageSize?: number;
}) {
  return http.request<ApiResult<PageResult<DefectRow>>>(
    "get",
    "/qms/defect/list",
    { params }
  );
}

export function getDefectStats() {
  return http.request<ApiResult<DefectStats>>("get", "/qms/defect/stats");
}

export function getDefectDetail(id: number | string) {
  return http.request<ApiResult<DefectRow>>("get", "/qms/defect/detail", {
    params: { id }
  });
}

export function saveDefect(data: DefectForm) {
  return http.request<ApiResult<DefectRow>>("post", "/qms/defect/save", {
    data
  });
}

export function createDefectFromInspection(id: number | string) {
  return http.request<ApiResult<DefectRow>>(
    "post",
    "/qms/defect/from-inspection",
    { data: { id } }
  );
}

export function disposeDefect(data: {
  id: number | string;
  process: string;
  owner?: string;
  remark?: string;
}) {
  return http.request<ApiResult<DefectRow>>("post", "/qms/defect/dispose", {
    data
  });
}

export function closeDefect(data: { id: number | string; remark?: string }) {
  return http.request<ApiResult<DefectRow>>("post", "/qms/defect/close", {
    data
  });
}

export function deleteDefect(id: number | string) {
  return http.request<ApiResult<null>>("post", "/qms/defect/delete", {
    data: { id }
  });
}
