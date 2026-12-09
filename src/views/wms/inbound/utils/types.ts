/** 入库类型：采购入库 / 完工入库 / 委外回厂 / 退货入库 / 盘盈入库 */
export type InboundType =
  "purchase" | "finished" | "outsource" | "return" | "gain";

/** 状态机：草稿 → 待检 → 已入库；草稿可作废 */
export type InboundStatus = "draft" | "pending" | "stocked" | "void";

/** 明细行：批次号必填，合格 / 待检 / 不良三栏分离 */
export interface InboundItem {
  id?: number;
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  batchNo: string;
  qty: number;
  okQty: number;
  pendingQty: number;
  ngQty: number;
  price: number;
  amount: number;
  location: string;
}

export interface InboundDoc {
  id: number;
  docNo: string;
  type: InboundType;
  sourceNo: string;
  warehouse: string;
  partner: string;
  handler: string;
  docDate: string;
  status: InboundStatus;
  auditor: string;
  auditTime: string;
  remark: string;
  totalQty: number;
  totalAmount: number;
  items: InboundItem[];
}

export interface InboundForm {
  id?: number;
  type: InboundType;
  sourceNo: string;
  warehouse: string;
  partner: string;
  handler: string;
  docDate: string;
  remark: string;
  items: InboundItem[];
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
