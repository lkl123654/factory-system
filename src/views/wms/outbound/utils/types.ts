/** 出库类型：生产领料 / 销售发货 / 报废出库 / 调拨出库 / 退货出库 */
export type OutboundType = "issue" | "sale" | "scrap" | "transfer" | "return";

/** 状态机：草稿 → 待出库 → 已出库；草稿可作废 */
export type OutboundStatus = "draft" | "pending" | "outed" | "void";

/** 明细行：批次号必填，出库先校验可用量，不做负库存 */
export interface OutboundItem {
  id?: number;
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  batchNo: string;
  location?: string;
  qty: number;
  price: number;
  amount: number;
}

export interface OutboundDoc {
  id: number;
  docNo: string;
  type: OutboundType;
  sourceNo: string;
  warehouse: string;
  receiver: string;
  dept: string;
  docDate: string;
  status: OutboundStatus;
  handler: string;
  auditor: string;
  auditTime: string;
  remark: string;
  totalQty: number;
  totalAmount: number;
  items: OutboundItem[];
}

export interface OutboundForm {
  id?: number;
  type: OutboundType;
  sourceNo: string;
  warehouse: string;
  receiver: string;
  dept: string;
  docDate: string;
  remark: string;
  items: OutboundItem[];
}

/** 可选出库批次（下拉用） */
export interface StockOption {
  value: string;
  label: string;
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  batchNo: string;
  warehouse: string;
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
