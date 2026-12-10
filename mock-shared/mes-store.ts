/**
 * 工单共享内存（mock 内部专用）。
 *
 * 为什么需要这个文件：vite-plugin-fake-server 会把每个 mock 文件单独打包，
 * 于是 `mock/mes-workorder.ts` 和 `mock/mes-report.ts` 各自持有一份模块级数组，
 * 报工就写不回工单。把工单数组挂到 globalThis 上，两个 mock 文件才能操作同一份数据。
 * 真实后端不需要这层，它本来就是一个数据库。
 */
export interface WorkOrderLike {
  id: number;
  orderNo: string;
  qty: number;
  finishedQty: number;
  defectQty: number;
  status: string;
  actualStart: string;
  actualEnd: string;
  [key: string]: any;
}

const GLOBAL_KEY = "__CNC_WORKORDER_STORE__";

const globalScope = globalThis as any;

/** 注册工单数组（只有 mock/mes-workorder.ts 调用一次） */
export function registerWorkOrders(rows: WorkOrderLike[]): WorkOrderLike[] {
  if (!globalScope[GLOBAL_KEY]) {
    globalScope[GLOBAL_KEY] = { rows };
  }
  return globalScope[GLOBAL_KEY].rows as WorkOrderLike[];
}

/** 取工单数组（其它 mock 文件用） */
export function workOrderRows(): WorkOrderLike[] {
  return (globalScope[GLOBAL_KEY]?.rows ?? []) as WorkOrderLike[];
}

const REPORT_KEY = "__CNC_REPORT_STORE__";

/** 注册报工数组（只有 mock/mes-report.ts 调用一次），车间看板要按它算产量与良率 */
export function registerReports(rows: any[]): any[] {
  if (!globalScope[REPORT_KEY]) {
    globalScope[REPORT_KEY] = { rows };
  }
  return globalScope[REPORT_KEY].rows as any[];
}

/** 取报工数组（车间看板用） */
export function reportRows(): any[] {
  return (globalScope[REPORT_KEY]?.rows ?? []) as any[];
}

export function findWorkOrder(orderNo: string): WorkOrderLike | undefined {
  return workOrderRows().find(r => r.orderNo === orderNo);
}

/** 报工是完工数量的唯一回写来源 */
export function applyReportDelta(
  orderNo: string,
  okDelta: number,
  ngDelta: number,
  time: string
): WorkOrderLike | undefined {
  const row = findWorkOrder(orderNo);
  if (!row) return undefined;

  row.finishedQty = Math.max(0, Number(row.finishedQty || 0) + okDelta);
  row.defectQty = Math.max(0, Number(row.defectQty || 0) + ngDelta);
  if (!row.actualStart) row.actualStart = time;

  const qty = Number(row.qty || 0);
  if (
    row.finishedQty > 0 &&
    ["draft", "issued", "dispatched"].includes(row.status)
  ) {
    row.status = "producing";
  }
  if (
    qty > 0 &&
    row.finishedQty >= qty &&
    ["producing", "issued", "dispatched"].includes(row.status)
  ) {
    row.status = "finished";
    row.actualEnd = time;
  }
  // 删报工把数量退回去时，工单要从「已完工」回到「生产中」
  if (row.status === "finished" && row.finishedQty < qty) {
    row.status = "producing";
    row.actualEnd = "";
  }
  return row;
}
