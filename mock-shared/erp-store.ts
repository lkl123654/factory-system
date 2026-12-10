/**
 * 共享库存内存账（mock 专用，不进生产包）
 *
 * 为什么单独抽一个文件：入库、出库、库存台账三组假接口必须读写同一本账，
 * 否则「入库审核后库存不动」「出库不看可用量」这类问题在演示阶段就看不出来。
 *
 * 规则：
 * 1) 库存按「物料 + 批次号 + 仓库」三条一起定位，同一物料不同批次是两行；
 * 2) 入库审核（stocked）加账，出库审核（outed）减账，每次变动写一条流水；
 * 3) 出库前先 checkOutbound 校验可用量，不足直接拒绝，不做负库存。
 */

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

export interface StockItemInput {
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  batchNo: string;
  qty: number;
  location?: string;
}

export interface Shortage {
  materialCode: string;
  materialName: string;
  batchNo: string;
  request: number;
  available: number;
}

function pad(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

export function nowText() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const initialRows: StockRow[] = [
  {
    id: 1,
    materialCode: "M-AL-6061-20",
    materialName: "6061 铝板",
    spec: "20×200×500",
    unit: "张",
    warehouse: "原材料库 A",
    batchNo: "B20261201-01",
    location: "A-03-02",
    qty: 42,
    safetyQty: 20,
    updatedAt: "2026-12-01 09:12"
  },
  {
    id: 2,
    materialCode: "M-AL-6061-20",
    materialName: "6061 铝板",
    spec: "20×200×500",
    unit: "张",
    warehouse: "原材料库 A",
    batchNo: "B20261205-02",
    location: "A-03-05",
    qty: 30,
    safetyQty: 20,
    updatedAt: "2026-12-05 14:20"
  },
  {
    id: 3,
    materialCode: "M-AL-7075-30",
    materialName: "7075 铝板",
    spec: "30×150×300",
    unit: "张",
    warehouse: "原材料库 A",
    batchNo: "B20261203-01",
    location: "A-05-01",
    qty: 12,
    safetyQty: 20,
    updatedAt: "2026-12-03 10:05"
  },
  {
    id: 4,
    materialCode: "M-SS-304-40",
    materialName: "304 不锈钢棒",
    spec: "Φ40×1000",
    unit: "支",
    warehouse: "原材料库 A",
    batchNo: "B20261128-02",
    location: "A-01-04",
    qty: 30,
    safetyQty: 15,
    updatedAt: "2026-11-28 16:40"
  },
  {
    id: 5,
    materialCode: "M-ST-45-60",
    materialName: "45# 圆钢",
    spec: "Φ60×2000",
    unit: "支",
    warehouse: "原材料库 A",
    batchNo: "B20261129-01",
    location: "A-02-03",
    qty: 8,
    safetyQty: 12,
    updatedAt: "2026-11-29 11:30"
  },
  {
    id: 6,
    materialCode: "M-CU-H62-25",
    materialName: "H62 铜棒",
    spec: "Φ25×500",
    unit: "支",
    warehouse: "半成品库 B",
    batchNo: "B20261202-03",
    location: "B-04-01",
    qty: 18,
    safetyQty: 10,
    updatedAt: "2026-12-02 15:00"
  },
  {
    id: 7,
    materialCode: "M-PM-POM-50",
    materialName: "POM 板",
    spec: "10×500×1000",
    unit: "张",
    warehouse: "原材料库 A",
    batchNo: "B20261206-01",
    location: "A-06-02",
    qty: 26,
    safetyQty: 15,
    updatedAt: "2026-12-06 08:45"
  },
  {
    id: 8,
    materialCode: "P-KNIFE-16",
    materialName: "刀片 DCMT070204",
    spec: "涂层硬质合金",
    unit: "盒",
    warehouse: "刀具库 D",
    batchNo: "B20261204-05",
    location: "D-02-08",
    qty: 6,
    safetyQty: 8,
    updatedAt: "2026-12-04 13:10"
  },
  {
    id: 9,
    materialCode: "P-COOL-10",
    materialName: "切削液",
    spec: "20L/桶",
    unit: "桶",
    warehouse: "刀具库 D",
    batchNo: "B20261125-01",
    location: "D-05-02",
    qty: 14,
    safetyQty: 6,
    updatedAt: "2026-11-25 09:00"
  },
  {
    id: 10,
    materialCode: "F-TC4-7033",
    materialName: "TC4 钛合金接头",
    spec: "DWG-TI-7033",
    unit: "件",
    warehouse: "成品库 C",
    batchNo: "BF20261201-01",
    location: "C-01-03",
    qty: 12,
    safetyQty: 5,
    updatedAt: "2026-12-01 17:30"
  },
  {
    id: 11,
    materialCode: "F-AL-2031",
    materialName: "7075 铝盒体上盖",
    spec: "DWG-AL-2031",
    unit: "件",
    warehouse: "成品库 C",
    batchNo: "BF20261203-02",
    location: "C-02-01",
    qty: 20,
    safetyQty: 8,
    updatedAt: "2026-12-03 18:20"
  },
  {
    id: 12,
    materialCode: "F-AL-1024",
    materialName: "6061 铝板安装支架",
    spec: "DWG-AL-1024",
    unit: "件",
    warehouse: "成品库 C",
    batchNo: "BF20261205-01",
    location: "C-03-04",
    qty: 16,
    safetyQty: 10,
    updatedAt: "2026-12-05 16:10"
  }
];

const initialMoves: StockMove[] = [
  {
    id: 1,
    time: "2026-12-01 09:12",
    direction: "in",
    docType: "purchase",
    docNo: "IN202612011",
    materialCode: "M-AL-6061-20",
    materialName: "6061 铝板",
    spec: "20×200×500",
    batchNo: "B20261201-01",
    warehouse: "原材料库 A",
    qty: 42,
    balance: 42,
    operator: "王仓库"
  },
  {
    id: 2,
    time: "2026-12-03 10:05",
    direction: "in",
    docType: "purchase",
    docNo: "IN202612032",
    materialCode: "M-AL-7075-30",
    materialName: "7075 铝板",
    spec: "30×150×300",
    batchNo: "B20261203-01",
    warehouse: "原材料库 A",
    qty: 20,
    balance: 20,
    operator: "李仓管"
  },
  {
    id: 3,
    time: "2026-12-04 09:20",
    direction: "out",
    docType: "issue",
    docNo: "OT202612040",
    materialCode: "M-AL-7075-30",
    materialName: "7075 铝板",
    spec: "30×150×300",
    batchNo: "B20261203-01",
    warehouse: "原材料库 A",
    qty: 8,
    balance: 12,
    operator: "赵领料"
  },
  {
    id: 4,
    time: "2026-12-05 16:10",
    direction: "in",
    docType: "finished",
    docNo: "IN202612053",
    materialCode: "F-AL-1024",
    materialName: "6061 铝板安装支架",
    spec: "DWG-AL-1024",
    batchNo: "BF20261205-01",
    warehouse: "成品库 C",
    qty: 16,
    balance: 16,
    operator: "周统计"
  },
  {
    id: 5,
    time: "2026-12-06 08:45",
    direction: "in",
    docType: "purchase",
    docNo: "IN202612061",
    materialCode: "M-PM-POM-50",
    materialName: "POM 板",
    spec: "10×500×1000",
    batchNo: "B20261206-01",
    warehouse: "原材料库 A",
    qty: 26,
    balance: 26,
    operator: "王仓库"
  },
  {
    id: 6,
    time: "2026-12-07 14:30",
    direction: "out",
    docType: "issue",
    docNo: "OT202612071",
    materialCode: "P-KNIFE-16",
    materialName: "刀片 DCMT070204",
    spec: "涂层硬质合金",
    batchNo: "B20261204-05",
    warehouse: "刀具库 D",
    qty: 4,
    balance: 6,
    operator: "赵领料"
  }
];

/**
 * 关键：vite-plugin-fake-server 用 esbuild 把每个 mock 文件各自打包一份，
 * 于是同一个 erp-store 会在每个 mock 文件里各有一份模块实例——数组不共享，
 * 入库加账后台账就看不到了。做法是把真正的数据挂到 globalThis 上，
 * 每个打包副本都指向同一个对象，进程内只有一份账。
 */
const GLOBAL_KEY = "__CNC_ERP_STORE__";

interface StoreShape {
  rows: StockRow[];
  moves: StockMove[];
  rowId: number;
  moveId: number;
}

const globalScope = globalThis as any;
const store: StoreShape =
  globalScope[GLOBAL_KEY] ||
  (globalScope[GLOBAL_KEY] = {
    rows: initialRows,
    moves: initialMoves,
    rowId: 1000,
    moveId: 5000
  });

export const stockRows = store.rows;

export const stockMoves = store.moves;

function findRow(materialCode: string, batchNo: string, warehouse: string) {
  return stockRows.find(
    row =>
      row.materialCode === materialCode &&
      row.batchNo === batchNo &&
      row.warehouse === warehouse
  );
}

function pushMove(move: Omit<StockMove, "id">) {
  stockMoves.unshift({ ...move, id: ++store.moveId });
}

/** 入库审核：按「物料 + 批次 + 仓库」加账，没有就新建一行 */
export function applyInbound(params: {
  docNo: string;
  docType: string;
  warehouse: string;
  items: StockItemInput[];
  operator: string;
  time?: string;
}) {
  const time = params.time || nowText();
  params.items.forEach(item => {
    const qty = Number(item.qty) || 0;
    if (qty <= 0) return;
    let row = findRow(item.materialCode, item.batchNo, params.warehouse);
    if (!row) {
      row = {
        id: ++store.rowId,
        materialCode: item.materialCode,
        materialName: item.materialName,
        spec: item.spec,
        unit: item.unit,
        warehouse: params.warehouse,
        batchNo: item.batchNo,
        location: item.location || "待分配",
        qty: 0,
        safetyQty: 10,
        updatedAt: time
      };
      stockRows.push(row);
    }
    row.qty += qty;
    row.updatedAt = time;
    pushMove({
      time,
      direction: "in",
      docType: params.docType,
      docNo: params.docNo,
      materialCode: row.materialCode,
      materialName: row.materialName,
      spec: row.spec,
      batchNo: row.batchNo,
      warehouse: row.warehouse,
      qty,
      balance: row.qty,
      operator: params.operator
    });
  });
}

/** 出库前校验：返回所有缺料行，空数组表示可以出库 */
export function checkOutbound(params: {
  warehouse: string;
  items: StockItemInput[];
}): Shortage[] {
  const result: Shortage[] = [];
  params.items.forEach(item => {
    const need = Number(item.qty) || 0;
    if (need <= 0) return;
    const row = findRow(item.materialCode, item.batchNo, params.warehouse);
    const available = row?.qty ?? 0;
    if (available < need) {
      result.push({
        materialCode: item.materialCode,
        materialName: item.materialName,
        batchNo: item.batchNo,
        request: need,
        available
      });
    }
  });
  return result;
}

/** 出库审核：先校验再扣减，扣不成就整单不出（不做负库存） */
export function applyOutbound(params: {
  docNo: string;
  docType: string;
  warehouse: string;
  items: StockItemInput[];
  operator: string;
  time?: string;
}): { ok: boolean; shortages: Shortage[] } {
  const shortages = checkOutbound({
    warehouse: params.warehouse,
    items: params.items
  });
  if (shortages.length) return { ok: false, shortages };
  const time = params.time || nowText();
  params.items.forEach(item => {
    const qty = Number(item.qty) || 0;
    if (qty <= 0) return;
    const row = findRow(item.materialCode, item.batchNo, params.warehouse)!;
    row.qty -= qty;
    row.updatedAt = time;
    pushMove({
      time,
      direction: "out",
      docType: params.docType,
      docNo: params.docNo,
      materialCode: row.materialCode,
      materialName: row.materialName,
      spec: row.spec,
      batchNo: row.batchNo,
      warehouse: row.warehouse,
      qty,
      balance: row.qty,
      operator: params.operator
    });
  });
  return { ok: true, shortages: [] };
}

/** 库存台账查询：关键字 / 仓库 / 只看低于安全库存 */
export function queryStock(params: {
  keyword?: string;
  warehouse?: string;
  lowOnly?: boolean | string;
}) {
  let list = stockRows.slice();
  const keyword = String(params.keyword || "").toLowerCase();
  if (keyword) {
    list = list.filter(
      row =>
        row.materialCode.toLowerCase().includes(keyword) ||
        row.materialName.toLowerCase().includes(keyword) ||
        row.batchNo.toLowerCase().includes(keyword) ||
        row.location.toLowerCase().includes(keyword)
    );
  }
  if (params.warehouse) {
    list = list.filter(row => row.warehouse === params.warehouse);
  }
  if (params.lowOnly === true || params.lowOnly === "true") {
    list = list.filter(row => row.qty < row.safetyQty);
  }
  return list;
}

/** 台账顶部统计 */
export function stockStats() {
  const totalQty = stockRows.reduce((sum, row) => sum + row.qty, 0);
  const lowCount = stockRows.filter(row => row.qty < row.safetyQty).length;
  const warehouses = new Set(stockRows.map(row => row.warehouse));
  const monthOut = stockMoves.filter(
    move => move.direction === "out" && move.time.startsWith("2026-12")
  ).length;
  return {
    kindCount: stockRows.length,
    totalQty,
    lowCount,
    warehouseCount: warehouses.size,
    monthOut
  };
}

/** 某个物料的出入库流水 */
export function queryMoves(params: {
  materialCode: string;
  batchNo?: string;
  warehouse?: string;
}) {
  return stockMoves.filter(
    move =>
      move.materialCode === params.materialCode &&
      (!params.batchNo || move.batchNo === params.batchNo) &&
      (!params.warehouse || move.warehouse === params.warehouse)
  );
}

/** 按物料 + 批次 + 仓库取一行库存，取不到返回 undefined */
export function findStockRow(
  materialCode: string,
  batchNo: string,
  warehouse: string
) {
  return findRow(materialCode, batchNo, warehouse);
}

/** 盘点快照：生成盘点单时把当前账存数量拍下来，之后账变也不影响这张单 */
export function stockSnapshot(warehouse?: string) {
  const list = warehouse
    ? stockRows.filter(row => row.warehouse === warehouse)
    : stockRows;
  return list
    .slice()
    .sort((a, b) => a.materialCode.localeCompare(b.materialCode))
    .map(row => ({
      materialCode: row.materialCode,
      materialName: row.materialName,
      spec: row.spec,
      unit: row.unit,
      warehouse: row.warehouse,
      batchNo: row.batchNo,
      location: row.location,
      bookQty: row.qty
    }));
}

/**
 * 盘点调整：diff > 0 盘盈加账，diff < 0 盘亏扣账；扣成负数直接拒绝。
 * 与入库/出库审核一样写流水（单据类型「库存盘点」），台账上能查到是谁在什么时候调的。
 */
export function adjustStock(params: {
  docNo: string;
  materialCode: string;
  batchNo: string;
  warehouse: string;
  diff: number;
  operator: string;
  time?: string;
}): { ok: boolean; message?: string; balance: number } {
  const diff = Number(params.diff) || 0;
  const row = findRow(params.materialCode, params.batchNo, params.warehouse);
  if (!row) {
    return { ok: false, message: "库存里没有这个批次，无法调整", balance: 0 };
  }
  const next = row.qty + diff;
  if (next < 0) {
    return {
      ok: false,
      message: `盘亏数量超过账面库存，当前只有 ${row.qty}，无法调 -${Math.abs(diff)}`,
      balance: row.qty
    };
  }
  if (diff === 0) return { ok: true, balance: row.qty };
  const time = params.time || nowText();
  row.qty = next;
  row.updatedAt = time;
  pushMove({
    time,
    direction: diff > 0 ? "in" : "out",
    docType: "库存盘点",
    docNo: params.docNo,
    materialCode: row.materialCode,
    materialName: row.materialName,
    spec: row.spec,
    batchNo: row.batchNo,
    warehouse: row.warehouse,
    qty: Math.abs(diff),
    balance: row.qty,
    operator: params.operator
  });
  return { ok: true, balance: row.qty };
}

/** 报废扣账：不良品处理选「报废」时用，走和出库一样的扣减规则，不做负库存 */
export function applyScrap(params: {
  docNo: string;
  materialCode: string;
  batchNo: string;
  warehouse: string;
  qty: number;
  operator: string;
  time?: string;
}): { ok: boolean; message?: string } {
  const qty = Number(params.qty) || 0;
  if (qty <= 0) return { ok: true };
  const row = findRow(params.materialCode, params.batchNo, params.warehouse);
  const available = row?.qty ?? 0;
  if (available < qty) {
    return {
      ok: false,
      message: `库存不足：${params.materialCode}（批次 ${params.batchNo}）需要 ${qty}，可用 ${available}`
    };
  }
  return adjustStock({
    ...params,
    diff: -qty
  });
}
