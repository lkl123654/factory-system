/** 检验类型：来料 / 首件 / 巡检 / 成品终检 */
export type InspectionSourceType = "incoming" | "first" | "patrol" | "final";

/** 状态机：草稿 → 待检验 → 合格 / 不合格 */
export type InspectionStatus = "draft" | "waiting" | "passed" | "failed";

export interface InspectionDoc {
  id: number;
  inspNo: string;
  sourceType: InspectionSourceType;
  sourceNo: string;
  materialName: string;
  spec: string;
  batchNo: string;
  qty: number;
  sampleQty: number;
  okQty: number;
  ngQty: number;
  defectCode: string;
  inspector: string;
  inspTime: string;
  status: InspectionStatus;
  remark: string;
}

export interface InspectionForm {
  id?: number;
  sourceType: InspectionSourceType;
  sourceNo: string;
  materialName: string;
  spec: string;
  batchNo: string;
  qty: number;
  sampleQty: number;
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
