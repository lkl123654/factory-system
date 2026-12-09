import { http } from "@/utils/http";
import type {
  ApiResult,
  PageResult,
  WorkOrder,
  WorkOrderForm,
  WorkOrderStatus
} from "./types";

/** 工单分页查询 */
export const getWorkOrderList = (params: {
  keyword?: string;
  status?: WorkOrderStatus | "";
  priority?: string;
  currentPage?: number;
  pageSize?: number;
}) =>
  http.request<ApiResult<PageResult<WorkOrder>>>("get", "/mes/workorder/list", {
    params
  });

/** 工单详情 */
export const getWorkOrderDetail = (id: number) =>
  http.request<ApiResult<WorkOrder>>("get", "/mes/workorder/detail", {
    params: { id }
  });

/** 新建 / 编辑工单 */
export const saveWorkOrder = (data: WorkOrderForm) =>
  http.request<ApiResult<null>>("post", "/mes/workorder/save", { data });

/** 删除工单 */
export const deleteWorkOrder = (id: number) =>
  http.request<ApiResult<null>>("post", "/mes/workorder/delete", {
    data: { id }
  });
