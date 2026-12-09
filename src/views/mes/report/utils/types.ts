/** 班次 */
export type ShiftKey = "day" | "middle" | "night";

/** 报工记录（车间报工是完工数量 / 设备稼动率 / 良率的唯一数据源） */
export interface ReportRow {
  id: number;
  /** 报工单号 */
  reportNo: string;
  /** 工单号 */
  workOrderNo: string;
  /** 客户 */
  customer: string;
  /** 产品名称 */
  productName: string;
  /** 工序名称 */
  processName: string;
  /** 机台 */
  machine: string;
  /** 报工人 */
  operator: string;
  /** 班次 */
  shift: ShiftKey;
  /** 报工时间 */
  reportTime: string;
  /** 合格数 */
  okQty: number;
  /** 不良数 */
  ngQty: number;
  /** 不良代码（无不良时为空） */
  ngCode: string;
  /** 运行工时（小时） */
  runHours: number;
  /** 停机分钟 */
  stopMinutes: number;
  /** 停机原因（无停机时为空） */
  stopReason: string;
  /** 良率 %（后端算好给前端） */
  rate: number;
  /** 备注 */
  remark: string;
}

/** 报工表单 */
export interface ReportForm {
  id?: number;
  workOrderNo: string;
  customer: string;
  productName: string;
  processName: string;
  machine: string;
  operator: string;
  shift: ShiftKey;
  reportTime: string;
  okQty: number;
  ngQty: number;
  ngCode: string;
  runHours: number;
  stopMinutes: number;
  stopReason: string;
  remark: string;
}

/** 顶部统计卡片 */
export interface ReportStats {
  /** 报工记录数 */
  total: number;
  /** 合格总数 */
  okQty: number;
  /** 不良总数 */
  ngQty: number;
  /** 综合良率 % */
  rate: number;
  /** 累计停机分钟 */
  stopMinutes: number;
  /** 累计运行工时 */
  runHours: number;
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

/** 不良代码（车间质量问题归因，良率分析的最小颗粒度） */
export const NG_CODES = [
  "尺寸超差",
  "表面划伤",
  "毛刺未清",
  "装夹变形",
  "刀具磨损",
  "程序错误",
  "材料缺陷",
  "其他"
] as const;

/** 停机原因（OEE 损失时间归因） */
export const STOP_REASONS = [
  "换刀",
  "调机",
  "待料",
  "待检",
  "设备故障",
  "程序调试",
  "缺人",
  "其他"
] as const;
