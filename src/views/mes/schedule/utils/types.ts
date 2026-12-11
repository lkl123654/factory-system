export interface ScheduleDay {
  date: string;
  label: string;
  short: string;
}

export interface ScheduleMachine {
  code: string;
  name: string;
  capacity: number;
}

export interface ScheduleEntry {
  id: number;
  workOrderNo: string;
  productName: string;
  customer: string;
  machine: string;
  startDate: string;
  endDate: string;
  planQty: number;
  finishedQty: number;
  hours: number;
  status: "planned" | "running" | "done";
  note: string;
  owner: string;
}

export interface ScheduleLoad {
  machine: string;
  date: string;
  hours: number;
  capacity: number;
  rate: number;
  over: boolean;
}

export interface PendingOrder {
  workOrderNo: string;
  productName: string;
  customer: string;
  qty: number;
  finishedQty: number;
  planEnd: string;
}

export interface ScheduleStats {
  entries: number;
  planQty: number;
  busyMachines: number;
  totalMachines: number;
  avgRate: number;
  overload: number;
  pendingOrders: number;
}

export interface ScheduleWeek {
  weekStart: string;
  weekEnd: string;
  days: ScheduleDay[];
  machines: ScheduleMachine[];
  entries: ScheduleEntry[];
  load: ScheduleLoad[];
  pendingOrders: PendingOrder[];
  stats: ScheduleStats;
}

export interface ScheduleForm {
  id?: number;
  workOrderNo: string;
  machine: string;
  startDate: string;
  endDate: string;
  planQty: number;
  note: string;
}

export interface ApiResult<T> {
  code: number;
  message: string;
  data: T;
}
