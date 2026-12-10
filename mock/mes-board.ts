import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { reportRows, workOrderRows } from "../mock-shared/mes-store";

/**
 * 车间大屏数据（聚合口径）
 *
 * 这里不另造一份假数据，全部从共享的「工单账」和「报工账」里现算，
 * 所以在报工页登记一条、看板上的合格数/良率/机台进度会跟着变。
 * 真实后端建议在服务端做同样的聚合（一条 SQL 比前端遍历省事），
 * 接口形状照这个返回即可。
 */

const MACHINE_ORDER = [
  "CNC-01",
  "CNC-02",
  "CNC-03",
  "TURN-01",
  "TURN-02",
  "MC-05",
  "手工"
];

function pad(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

function nowText() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function dateOf(time: string) {
  return (time || "").slice(0, 10);
}

function sum(list: number[]) {
  return list.reduce((a, b) => a + b, 0);
}

/** 近 7 天（按报工日期）产量与不良 */
function buildTrend(reports: any[]) {
  const byDate = new Map<string, { ok: number; ng: number }>();
  reports.forEach(r => {
    const key = dateOf(r.reportTime);
    if (!key) return;
    const cur = byDate.get(key) || { ok: 0, ng: 0 };
    cur.ok += Number(r.okQty || 0);
    cur.ng += Number(r.ngQty || 0);
    byDate.set(key, cur);
  });
  const dates = [...byDate.keys()].sort().slice(-7);
  return dates.map(date => ({
    date,
    label: date.slice(5).replace("-", "/"),
    ok: byDate.get(date)!.ok,
    ng: byDate.get(date)!.ng
  }));
}

/** 按某个字符串字段汇总，取前 N */
function topBy(
  rows: any[],
  keyField: string,
  valueField: string,
  limit: number
) {
  const map = new Map<string, number>();
  rows.forEach(r => {
    const key = r[keyField];
    const val = Number(r[valueField] || 0);
    if (!key || !val) return;
    map.set(key, (map.get(key) || 0) + val);
  });
  return [...map.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

function buildMachines(orders: any[]) {
  const codes = new Set<string>(MACHINE_ORDER);
  orders.forEach(o => {
    // 只统计真正的设备（CNC/TURN/MC 与手工工位）；「清洗机」「质检」这些是工序名，不当机台看
    const code = String(o.machine || "");
    if (/^(CNC|TURN|MC)-/.test(code) || code === "手工") codes.add(code);
  });
  return [...codes].map(code => {
    const running = orders.find(
      o => o.machine === code && o.status === "producing"
    );
    const queued = orders.find(
      o =>
        o.machine === code &&
        ["issued", "dispatched"].includes(String(o.status))
    );
    const target = running || queued;
    return {
      code,
      status: running ? "running" : "idle",
      orderNo: target?.orderNo || "",
      product: target?.productName || "",
      finished: Number(target?.finishedQty || 0),
      qty: Number(target?.qty || 0),
      owner: target?.owner || ""
    };
  });
}

export default defineFakeRoute([
  {
    url: "/mes/board/summary",
    method: "get",
    response: () => {
      const orders = workOrderRows();
      const reports = reportRows();

      const okQty = sum(reports.map(r => Number(r.okQty || 0)));
      const ngQty = sum(reports.map(r => Number(r.ngQty || 0)));
      const rate = okQty + ngQty > 0 ? (okQty / (okQty + ngQty)) * 100 : 0;

      const active = orders.filter(o =>
        ["issued", "dispatched", "producing"].includes(String(o.status))
      );
      const openQty = sum(active.map(o => Number(o.qty || 0)));
      const openFinished = sum(active.map(o => Number(o.finishedQty || 0)));

      const machines = buildMachines(orders);
      const runningCount = machines.filter(m => m.status === "running").length;

      return {
        code: 0,
        message: "操作成功",
        data: {
          generatedAt: nowText(),
          kpi: {
            activeOrders: active.length,
            producingOrders: active.filter(o => o.status === "producing")
              .length,
            okQty,
            ngQty,
            rate: Number(rate.toFixed(1)),
            finishRate:
              openQty > 0
                ? Number(((openFinished / openQty) * 100).toFixed(1))
                : 0,
            stopMinutes: sum(reports.map(r => Number(r.stopMinutes || 0))),
            runHours: Number(
              sum(reports.map(r => Number(r.runHours || 0))).toFixed(1)
            ),
            machinesRunning: runningCount,
            machinesTotal: machines.length
          },
          trend: buildTrend(reports),
          processes: topBy(reports, "processName", "okQty", 6),
          defects: topBy(reports, "ngCode", "ngQty", 5),
          stops: topBy(reports, "stopReason", "stopMinutes", 5),
          machines,
          orders: active
            .slice()
            .sort(
              (a, b) => Number(b.finishedQty || 0) - Number(a.finishedQty || 0)
            )
            .slice(0, 6)
            .map(o => ({
              orderNo: o.orderNo,
              customer: o.customer,
              product: o.productName,
              machine: o.machine,
              finished: Number(o.finishedQty || 0),
              qty: Number(o.qty || 0),
              status: o.status,
              planEnd: o.planEnd
            })),
          recent: reports
            .slice()
            .sort((a, b) =>
              String(b.reportTime).localeCompare(String(a.reportTime))
            )
            .slice(0, 6)
            .map(r => ({
              time: String(r.reportTime).slice(11),
              orderNo: r.workOrderNo,
              process: r.processName,
              machine: r.machine,
              ok: Number(r.okQty || 0),
              ng: Number(r.ngQty || 0),
              operator: r.operator
            }))
        }
      };
    }
  }
]);
