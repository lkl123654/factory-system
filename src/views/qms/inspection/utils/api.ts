import { http } from "@/utils/http";
import type {
  ApiResult,
  InspectionDoc,
  InspectionForm,
  PageResult
} from "./types";

export const getInspectionList = (params?: object) =>
  http.request<ApiResult<PageResult<InspectionDoc>>>(
    "get",
    "/qms/inspection/list",
    { params }
  );

export const getInspectionDetail = (id: number) =>
  http.request<ApiResult<InspectionDoc>>("get", "/qms/inspection/detail", {
    params: { id }
  });

export const saveInspection = (data: InspectionForm) =>
  http.request<ApiResult<null>>("post", "/qms/inspection/save", { data });

export const submitInspection = (id: number) =>
  http.request<ApiResult<null>>("post", "/qms/inspection/submit", {
    data: { id }
  });

export const judgeInspection = (data: {
  id: number;
  ngQty: number;
  defectCode?: string;
  inspector?: string;
  remark?: string;
}) => http.request<ApiResult<null>>("post", "/qms/inspection/judge", { data });

export const deleteInspection = (id: number) =>
  http.request<ApiResult<null>>("post", "/qms/inspection/delete", {
    data: { id }
  });
