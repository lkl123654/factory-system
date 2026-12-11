export type PickingStatus = "draft" | "pending" | "issued" | "void";

export interface PickingItem {
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  batchNo: string;
  warehouse: string;
  location: string;
  qty: number;
}

export interface PickingRow {
  id: number;
  docNo: string;
  workOrderNo: string;
  productName: string;
  workshop: string;
  picker: string;
  pickDate: string;
  status: PickingStatus;
  statusText?: string;
  items: PickingItem[];
  itemCount?: number;
  totalQty: number;
  remark: string;
  auditor: string;
  issueTime: string;
  createdAt: string;
}

export interface PickingForm {
  id?: number;
  workOrderNo: string;
  productName: string;
  workshop: string;
  picker: string;
  pickDate: string;
  items: PickingItem[];
  remark: string;
}

export interface StockOption {
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  warehouse: string;
  batchNo: string;
  location: string;
  available: number;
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

export const workshopOptions = ["机加工一车间", "机加工二车间", "装配车间"];
