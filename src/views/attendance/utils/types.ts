export interface AttKpi {
  expected: number;
  arrived: number;
  onDuty: number;
  late: number;
  early: number;
  absent: number;
  rate: number;
  devicesOnline: number;
  devicesTotal: number;
  todayPunches: number;
}

export interface DeptStat {
  dept: string;
  total: number;
  onDuty: number;
  arrived: number;
  late: number;
}

export interface OnDutyItem {
  empCode: string;
  name: string;
  dept: string;
  post: string;
  inTime: string;
  shift: string;
}

export interface AbsentItem {
  empCode: string;
  name: string;
  dept: string;
  shift: string;
  workStart: string;
}

export interface RecentPunch {
  name: string;
  empCode: string;
  dept: string;
  punchTime: string;
  type: "in" | "out";
  status: string;
  deviceSn: string;
}

export interface LiveSummary {
  generatedAt: string;
  kpi: AttKpi;
  byDept: DeptStat[];
  onDutyList: OnDutyItem[];
  absentList: AbsentItem[];
  recent: RecentPunch[];
}

export interface PunchRow {
  id: number;
  empCode: string;
  name: string;
  dept: string;
  punchTime: string;
  type: "in" | "out";
  deviceSn: string;
  mode: string;
  status: "normal" | "late" | "early" | "fixed";
  remark?: string;
}

export interface TrendItem {
  date: string;
  label: string;
  arrived: number;
  late: number;
  absent: number;
  rate: number;
}

export interface AttStats {
  trend: TrendItem[];
  today: { fixed: number; late: number; early: number; absent: number };
}

export interface EmployeeRow {
  id: number;
  empCode: string;
  name: string;
  dept: string;
  post: string;
  shiftKey: "day" | "middle" | "night";
  cardNo: string;
  status: "active" | "left";
  joinDate: string;
}

export interface DeviceRow {
  id: number;
  sn: string;
  name: string;
  location: string;
  model: string;
  ip: string;
  protocol: "adms" | "http" | "file";
  online: boolean;
  lastHeartbeat: string;
  todayCount: number;
  status: "normal" | "offline" | "paused";
}

export interface IntegrationMethod {
  key: string;
  name: string;
  hint: string;
  steps: string[];
  sample: string;
}

export interface IntegrationField {
  field: string;
  desc: string;
}

export interface IntegrationInfo {
  updatedAt: string;
  serverTime: string;
  methods: IntegrationMethod[];
  fields: IntegrationField[];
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
