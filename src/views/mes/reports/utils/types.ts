export interface ReportMetrics {
  /** 报工记录数 */
  reports: number;
  /** 合格数 */
  okQty: number;
  /** 不良数 */
  ngQty: number;
  /** 良率（%） */
  rate: number;
  /** 运行工时（h） */
  runHours: number;
  /** 停机分钟 */
  stopMinutes: number;
  /** 标准工时（h） */
  stdHours: number;
  /** 时间稼动率（%） */
  availability: number;
  /** 性能稼动率（%） */
  performance: number;
  /** 质量指数（%） */
  quality: number;
  /** OEE（%） */
  oee: number;
}

export interface TrendRow {
  date: string;
  label: string;
  okQty: number;
  ngQty: number;
  rate: number;
  runHours: number;
  stopMinutes: number;
  oee: number;
}

export interface MachineRow extends ReportMetrics {
  machine: string;
}

export interface ProcessRow extends ReportMetrics {
  processName: string;
}

export interface NameValue {
  name: string;
  value: number;
}

export interface ProductionReport {
  month: string;
  machine: string;
  generatedAt: string;
  months: string[];
  machineOptions: string[];
  kpi: ReportMetrics;
  trend: TrendRow[];
  machines: MachineRow[];
  processes: ProcessRow[];
  defects: NameValue[];
  stops: NameValue[];
}

export interface ApiResult<T> {
  code: number;
  message: string;
  data: T;
}
