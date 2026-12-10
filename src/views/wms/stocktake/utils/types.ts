export type StockTakeStatus = "draft" | "pending" | "adjusted" | "void";

export interface StockTakeRow {
  id: number;
  docNo: string;
  warehouse: string;
  takeDate: string;
  operator: string;
  status: StockTakeStatus;
  itemCount: number;
  diffItemCount: number;
  gainQty: number;
  lossQty: number;
  auditor: string;
  adjustTime: string;
  createdAt: string;
}

export interface StockTakeItem {
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  warehouse: string;
  batchNo: string;
  location: string;
  bookQty: number;
  realQty: number | null;
  diff: number;
  reason: string;
}

export interface StockTakeDoc extends StockTakeRow {
  items: StockTakeItem[];
  remark: string;
}

export interface StockTakeForm {
  id?: number;
  warehouse: string;
  takeDate: string;
  operator: string;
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
