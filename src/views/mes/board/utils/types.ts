export interface BoardKpi {
  activeOrders: number;
  producingOrders: number;
  okQty: number;
  ngQty: number;
  rate: number;
  finishRate: number;
  stopMinutes: number;
  runHours: number;
  machinesRunning: number;
  machinesTotal: number;
}

export interface TrendItem {
  date: string;
  label: string;
  ok: number;
  ng: number;
}

export interface NameValue {
  name: string;
  value: number;
}

export interface MachineItem {
  code: string;
  status: string;
  orderNo: string;
  product: string;
  finished: number;
  qty: number;
  owner: string;
}

export interface BoardOrder {
  orderNo: string;
  customer: string;
  product: string;
  machine: string;
  finished: number;
  qty: number;
  status: string;
  planEnd: string;
}

export interface RecentItem {
  time: string;
  orderNo: string;
  process: string;
  machine: string;
  ok: number;
  ng: number;
  operator: string;
}

export interface BoardSummary {
  generatedAt: string;
  kpi: BoardKpi;
  trend: TrendItem[];
  processes: NameValue[];
  defects: NameValue[];
  stops: NameValue[];
  machines: MachineItem[];
  orders: BoardOrder[];
  recent: RecentItem[];
}

export interface ApiResult<T> {
  code: number;
  message: string;
  data: T;
}
