/** 库存台账行：按「物料 + 批次 + 仓库」唯一 */
export interface StockRow {
  id: number;
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  warehouse: string;
  batchNo: string;
  location: string;
  qty: number;
  safetyQty: number;
  updatedAt: string;
}

/** 出入库流水：is in 为入库（绿），out 为出库（红） */
export interface StockMove {
  id: number;
  time: string;
  direction: "in" | "out";
  docType: string;
  docNo: string;
  materialCode: string;
  materialName: string;
  spec: string;
  batchNo: string;
  warehouse: string;
  qty: number;
  balance: number;
  operator: string;
}

export interface StockStats {
  kindCount: number;
  totalQty: number;
  lowCount: number;
  warehouseCount: number;
  monthOut: number;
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
