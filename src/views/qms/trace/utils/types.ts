export interface TraceBatch {
  batchNo: string;
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  warehouse: string;
  location: string;
  qty: number;
  safetyQty: number;
  updatedAt: string;
  inQty: number;
  outQty: number;
  movesCount: number;
}

export interface TraceMove {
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

export interface TimelineItem {
  time: string;
  type: string;
  title: string;
  detail: string;
  qty: number;
  balance: number | null;
  operator: string;
}

export interface TraceSummary {
  batchCount: number;
  totalQty: number;
  inQty: number;
  outQty: number;
  inspectionCount: number;
  defectCount: number;
  defectQty: number;
}

export interface TraceResult {
  keyword: string;
  matchedBy: string;
  material: {
    materialCode: string;
    materialName: string;
    spec: string;
    unit: string;
  } | null;
  batches: TraceBatch[];
  moves: TraceMove[];
  inspections: any[];
  defects: any[];
  timeline: TimelineItem[];
  summary: TraceSummary;
}

export interface ApiResult<T> {
  code: number;
  message: string;
  data: T;
}
