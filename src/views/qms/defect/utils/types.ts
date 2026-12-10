export type DefectStatus = "open" | "processing" | "closed";

export type DefectProcess = "rework" | "concession" | "return" | "scrap" | "";

export interface DefectRow {
  id: number;
  defectNo: string;
  sourceType: string;
  sourceNo: string;
  materialCode: string;
  materialName: string;
  spec: string;
  batchNo: string;
  warehouse: string;
  qty: number;
  unit: string;
  defectCode: string;
  defectDesc: string;
  process: DefectProcess;
  status: DefectStatus;
  owner: string;
  createdAt: string;
  closedAt: string;
  remark: string;
}

export interface DefectStats {
  total: number;
  open: number;
  processing: number;
  closed: number;
  scrapQty: number;
  pendingQty: number;
}

export interface DefectForm {
  id?: number;
  sourceType: string;
  sourceNo: string;
  materialCode: string;
  materialName: string;
  spec: string;
  batchNo: string;
  warehouse: string;
  qty: number;
  unit: string;
  defectCode: string;
  defectDesc: string;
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
