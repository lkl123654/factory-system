export type ShiftKey = "day" | "middle" | "night";

export type ShiftStatus = "draft" | "submitted";

export interface ShiftOrder {
  orderNo: string;
  productName: string;
  finished: number;
  qty: number;
  machine: string;
}

export interface ShiftRow {
  id: number;
  docNo: string;
  handoverDate: string;
  shiftKey: ShiftKey;
  shiftText: string;
  workshop: string;
  giver: string;
  taker: string;
  status: ShiftStatus;
  okQty: number;
  ngQty: number;
  orders: ShiftOrder[];
  orderCount?: number;
  machineIssues: string;
  todo: string;
  remark: string;
  submittedAt: string;
  createdAt: string;
}

export interface ShiftForm {
  id?: number;
  handoverDate: string;
  shiftKey: ShiftKey;
  workshop: string;
  giver: string;
  taker: string;
  okQty: number;
  ngQty: number;
  orders: ShiftOrder[];
  machineIssues: string;
  todo: string;
  remark: string;
}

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

export const shiftOptions = [
  { value: "day", label: "白班" },
  { value: "middle", label: "中班" },
  { value: "night", label: "夜班" }
];

export const workshopOptions = ["机加工一车间", "机加工二车间", "装配车间"];
