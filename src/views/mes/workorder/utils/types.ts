/** 工单状态：与后端状态机保持一致，前端只做展示与按钮可用性判断 */ export type WorkOrderStatus =
  | "draft"
  | "issued"
  | "dispatched"
  | "producing"
  | "finished"
  | "stocked"
  | "closed";

/** 工艺路线一行 = 一道工序（机台 + 程序版本 + 标准工时） */
export interface WorkOrderRoute {
  seq: number;
  name: string;
  machineType: string;
  machine: string;
  programNo: string;
  programVersion: string;
  hours: number;
  outsourced: boolean;
}

/** 报工记录：必须带停机原因与不良代码，是 OEE 与良率的唯一数据源 */
export interface WorkOrderReport {
  id: number;
  time: string;
  routeName: string;
  machine: string;
  operator: string;
  okQty: number;
  ngQty: number;
  scrapQty: number;
  hours: number;
  stopReason: string;
  defectCode: string;
}

export interface WorkOrder {
  id: number;
  orderNo: string;
  customerOrderNo: string;
  customer: string;
  productCode: string;
  productName: string;
  drawingNo: string;
  qty: number;
  finishedQty: number;
  defectQty: number;
  status: WorkOrderStatus;
  priority: "high" | "normal" | "low";
  planStart: string;
  planEnd: string;
  actualStart: string;
  actualEnd: string;
  machine: string;
  owner: string;
  remark: string;
  routes: WorkOrderRoute[];
  reports: WorkOrderReport[];
}

/** 表单只允许改「计划层」字段，数量与状态由报工回写，避免前端直接改状态 */
export interface WorkOrderForm {
  id?: number;
  customerOrderNo: string;
  customer: string;
  productCode: string;
  productName: string;
  drawingNo: string;
  qty: number;
  priority: string;
  planStart: string;
  planEnd: string;
  machine: string;
  owner: string;
  remark: string;
  /** 工艺路线随工单一起提交，后端生成工序 ID */
  routes: WorkOrderRoute[];
}

/** http 层已解包 axios 的 response.data，泛型 T 指整个信封，业务数据在 data 里 */
export interface ApiResult<T> {
  code: number;
  message: string;
  data: T;
}

export interface PageResult<T> {
  list: T[];
  total: number;
  pageSize: number;
  currentPage: number;
}
