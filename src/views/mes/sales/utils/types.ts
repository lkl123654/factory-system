/** 销售订单状态：草稿 → 已确认 → 已排产 → 生产中 → 已完结，作废是终态 */
export type SalesStatus =
  "draft" | "confirmed" | "scheduled" | "producing" | "done" | "void";

export interface SalesItem {
  productCode: string;
  productName: string;
  spec: string;
  drawingNo: string;
  material: string;
  qty: number;
  unit: string;
  price: number;
  amount: number;
  deliveredQty: number;
  workOrderNo: string;
}

export interface SalesRelatedOrder {
  workOrderNo: string;
  productName: string;
  qty: number;
  finishedQty: number;
  status: string;
  machine: string;
}

export interface SalesOrder {
  id: number;
  orderNo: string;
  customer: string;
  contact: string;
  customerPo: string;
  orderDate: string;
  deliveryDate: string;
  salesman: string;
  status: SalesStatus;
  statusLabel?: string;
  items: SalesItem[];
  totalQty: number;
  totalAmount: number;
  doneQty: number;
  workOrderCount?: number;
  remark: string;
  createdAt: string;
  related?: SalesRelatedOrder[];
}

export interface SalesForm {
  id?: number;
  customer: string;
  contact: string;
  customerPo: string;
  orderDate: string;
  deliveryDate: string;
  salesman: string;
  remark: string;
  items: SalesItem[];
}

export interface SalesStats {
  total: number;
  pending: number;
  scheduled: number;
  amount: number;
  overdue: number;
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
