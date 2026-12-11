import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { nowText } from "../mock-shared/erp-store";
import { workOrderRows } from "../mock-shared/mes-store";

/**
 * 生产排程：把工单排到「机台 + 日期」。
 * 核心约束只有一条 —— 一台机器一天能干的工时是有限的（默认 8 小时），
 * 排超了宁可拦住，也不要让车间照着做不到的计划干活。
 */

interface MachineDef {
  code: string;
  name: string;
  capacity: number;
}

interface ScheduleEntry {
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

const machines: MachineDef[] = [
  { code: "CNC-01", name: "CNC-01 立式加工中心", capacity: 8 },
  { code: "CNC-02", name: "CNC-02 立式加工中心", capacity: 8 },
  { code: "CNC-03", name: "CNC-03 龙门加工中心", capacity: 8 },
  { code: "CNC-04", name: "CNC-04 龙门加工中心", capacity: 8 },
  { code: "TURN-01", name: "TURN-01 数控车床", capacity: 8 },
  { code: "TURN-02", name: "TURN-02 数控车床", capacity: 8 },
  { code: "GRIND-01", name: "GRIND-01 平面磨床", capacity: 8 },
  { code: "手工", name: "手工 / 去毛刺工位", capacity: 8 }
];

const GLOBAL_KEY = "__CNC_SCHEDULE_STORE__";

interface ScheduleStore {
  rows: ScheduleEntry[];
  seq: number;
}

const scope = globalThis as any;

function pad(value: number, size = 2) {
  return String(value).padStart(size, "0");
}

function toDate(text: string) {
  const [year, month, day] = text.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function formatDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addDays(text: string, days: number) {
  const date = toDate(text);
  date.setDate(date.getDate() + days);
  return formatDate(date);
}

/** 本周一 */
function weekStartOf(text: string) {
  const date = toDate(text);
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - (day - 1));
  return formatDate(date);
}

function diffDays(from: string, to: string) {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86400000);
}

function hoursOfQty(qty: number) {
  return Math.max(0.5, Math.round(qty * 0.03 * 2) / 2);
}

function buildEntry(
  index: number,
  workOrder: any,
  machine: string,
  startDate: string,
  planQty: number
): ScheduleEntry {
  const hours = hoursOfQty(planQty);
  const span = Math.max(1, Math.ceil(hours / 8));
  const finished = Math.min(planQty, Number(workOrder?.finishedQty || 0));
  return {
    id: index,
    workOrderNo: workOrder?.orderNo || `WO2026${pad(index)}`,
    productName: workOrder?.productName || "—",
    customer: workOrder?.customer || "—",
    machine,
    startDate,
    endDate: addDays(startDate, span - 1),
    planQty,
    finishedQty: finished,
    hours,
    status: finished > 0 ? "running" : "planned",
    note: "",
    owner: workOrder?.owner || "陈计划"
  };
}

/** 用一份「临时排程表」算某机某天负荷，种子生成时用，避免排出来就超产能 */
function loadIn(rows: ScheduleEntry[], machine: string, date: string) {
  return rows
    .filter(row => row.machine === machine)
    .reduce((sum, row) => {
      if (date < row.startDate || date > row.endDate) return sum;
      const days = diffDays(row.startDate, row.endDate) + 1;
      return sum + row.hours / days;
    }, 0);
}

function seedRows(): ScheduleEntry[] {
  const workOrders = workOrderRows();
  const weekStart = weekStartOf(nowText().slice(0, 10));
  const rows: ScheduleEntry[] = [];
  const usedOrders = new Set<string>();

  const pool = workOrders.filter((row: any) =>
    ["issued", "dispatched", "producing"].includes(row.status)
  );
  const candidates = machines.filter(machine => machine.code !== "手工");
  let cursor = 0;

  for (const workOrder of pool) {
    if (rows.length >= 14) break;
    if (usedOrders.has(workOrder.orderNo)) continue;

    const remaining = Math.max(
      1,
      Number(workOrder.qty || 0) - Number(workOrder.finishedQty || 0)
    );
    let placed = false;

    for (let attempt = 0; attempt < 16 && !placed; attempt += 1) {
      const machine = candidates[(cursor + attempt) % candidates.length].code;
      const startDate = addDays(weekStart, (cursor + attempt) % 5);
      const planQty = Math.max(
        5,
        Math.round(remaining * (0.3 + 0.2 * ((cursor + attempt) % 3)))
      );
      const hours = hoursOfQty(planQty);
      const capacity = capacityOf(machine);
      if (loadIn(rows, machine, startDate) + hours > capacity) continue;
      rows.push(
        buildEntry(rows.length + 1, workOrder, machine, startDate, planQty)
      );
      usedOrders.add(workOrder.orderNo);
      placed = true;
    }
    cursor += 1;
  }
  return rows;
}
const store: ScheduleStore =
  scope[GLOBAL_KEY] ||
  (scope[GLOBAL_KEY] = { rows: [], seq: 100 } as ScheduleStore);

function ensureSeeded() {
  if (store.rows.length) return;
  store.rows.push(...seedRows());
}

export const scheduleRows = store.rows;

function maxId() {
  return store.rows.reduce((max, row) => Math.max(max, row.id), 0);
}

/** 某台机某天已被排掉的工时 */
function loadOf(machine: string, date: string, ignoreId = 0) {
  return store.rows
    .filter(row => row.machine === machine && row.id !== ignoreId)
    .reduce((sum, row) => {
      if (date < row.startDate || date > row.endDate) return sum;
      const days = diffDays(row.startDate, row.endDate) + 1;
      return sum + row.hours / days;
    }, 0);
}

function capacityOf(machine: string) {
  return machines.find(row => row.code === machine)?.capacity ?? 8;
}

/** 逐日检查排程是否会超机台日产能 */
function overBooked(
  machine: string,
  startDate: string,
  endDate: string,
  hours: number,
  ignoreId = 0
) {
  const days = diffDays(startDate, endDate) + 1;
  if (days <= 0) return { over: true, date: startDate, load: 0, capacity: 0 };
  const perDay = hours / days;
  const capacity = capacityOf(machine);
  for (let i = 0; i < days; i += 1) {
    const date = addDays(startDate, i);
    const load = loadOf(machine, date, ignoreId) + perDay;
    if (load > capacity + 0.001) {
      return { over: true, date, load: Math.round(load * 10) / 10, capacity };
    }
  }
  return { over: false, date: "", load: 0, capacity };
}

function schedulableOrders() {
  const used = new Set(store.rows.map(row => row.workOrderNo));
  return workOrderRows()
    .filter(
      (row: any) =>
        ["issued", "dispatched", "producing"].includes(row.status) &&
        !used.has(row.orderNo)
    )
    .slice(0, 60)
    .map((row: any) => ({
      workOrderNo: row.orderNo,
      productName: row.productName,
      customer: row.customer,
      qty: row.qty,
      finishedQty: row.finishedQty,
      planEnd: row.planEnd
    }));
}

export default defineFakeRoute([
  {
    url: "/mes/schedule/week",
    method: "get",
    response: ({ query }) => {
      ensureSeeded();
      const start = weekStartOf(String(query.start || nowText().slice(0, 10)));
      const days = Array.from({ length: 7 }, (_, i) => {
        const date = addDays(start, i);
        const weekday = [
          "周一",
          "周二",
          "周三",
          "周四",
          "周五",
          "周六",
          "周日"
        ][i];
        return { date, label: weekday, short: date.slice(5) };
      });
      const weekEnd = days[6].date;

      const entries = store.rows
        .filter(row => row.endDate >= start && row.startDate <= weekEnd)
        .sort((a, b) =>
          a.startDate === b.startDate
            ? a.machine.localeCompare(b.machine)
            : a.startDate.localeCompare(b.startDate)
        );

      const load = days.flatMap(day =>
        machines.map(machine => {
          const hours = Math.round(loadOf(machine.code, day.date) * 10) / 10;
          return {
            machine: machine.code,
            date: day.date,
            hours,
            capacity: machine.capacity,
            rate: Math.round((hours / machine.capacity) * 100),
            over: hours > machine.capacity + 0.001
          };
        })
      );

      const busyMachines = new Set(entries.map(row => row.machine)).size;
      const totalLoad = load.reduce((sum, item) => sum + item.hours, 0);
      const capacityTotal = load.reduce((sum, item) => sum + item.capacity, 0);
      const overload = load.filter(item => item.over).length;

      return {
        code: 0,
        message: "操作成功",
        data: {
          weekStart: start,
          weekEnd,
          days,
          machines,
          entries,
          load,
          pendingOrders: schedulableOrders(),
          stats: {
            entries: entries.length,
            planQty: entries.reduce((sum, row) => sum + row.planQty, 0),
            busyMachines,
            totalMachines: machines.length,
            avgRate: capacityTotal
              ? Math.round((totalLoad / capacityTotal) * 100)
              : 0,
            overload,
            pendingOrders: schedulableOrders().length
          }
        }
      };
    }
  },
  {
    url: "/mes/schedule/list",
    method: "get",
    response: ({ query }) => {
      ensureSeeded();
      const keyword = String(query.keyword || "").trim();
      const machine = String(query.machine || "");
      const currentPage = Number(query.currentPage) || 1;
      const pageSize = Number(query.pageSize) || 10;

      let list = [...store.rows].sort((a, b) =>
        a.startDate === b.startDate
          ? a.machine.localeCompare(b.machine)
          : a.startDate.localeCompare(b.startDate)
      );
      if (keyword) {
        list = list.filter(
          row =>
            row.workOrderNo.includes(keyword) ||
            row.productName.includes(keyword) ||
            row.customer.includes(keyword)
        );
      }
      if (machine) list = list.filter(row => row.machine === machine);

      const total = list.length;
      const start = (currentPage - 1) * pageSize;
      return {
        code: 0,
        message: "操作成功",
        data: {
          list: list.slice(start, start + pageSize),
          total,
          pageSize,
          currentPage
        }
      };
    }
  },
  {
    url: "/mes/schedule/save",
    method: "post",
    response: ({ body }) => {
      ensureSeeded();
      const payload = body || {};
      const workOrderNo = String(payload.workOrderNo || "");
      const machine = String(payload.machine || "");
      const startDate = String(payload.startDate || "");
      const endDate = String(payload.endDate || startDate);
      const planQty = Number(payload.planQty) || 0;

      if (!workOrderNo) {
        return { code: 4001, message: "请选择要排产的工单", data: null };
      }
      if (!machine) {
        return { code: 4001, message: "请选择机台", data: null };
      }
      if (!startDate || !endDate) {
        return { code: 4001, message: "开始和结束日期都要填", data: null };
      }
      if (endDate < startDate) {
        return {
          code: 4001,
          message: "结束日期不能早于开始日期",
          data: null
        };
      }
      if (planQty <= 0) {
        return {
          code: 4001,
          message: "计划数量要大于 0，排程要能算出工时",
          data: null
        };
      }

      const workOrder = workOrderRows().find(
        (row: any) => row.orderNo === workOrderNo
      );
      if (!workOrder) {
        return {
          code: 4004,
          message: `工单 ${workOrderNo} 不存在，刷新后重新选`,
          data: null
        };
      }

      const hours = hoursOfQty(planQty);
      const check = overBooked(
        machine,
        startDate,
        endDate,
        hours,
        Number(payload.id) || 0
      );
      if (check.over) {
        return {
          code: 4007,
          message: `机台产能不够：${machine} 在 ${check.date} 已排 ${
            Math.round(
              (check.load - hours / (diffDays(startDate, endDate) + 1)) * 10
            ) / 10
          } 小时，再加这张单要 ${
            Math.round(check.load * 10) / 10
          } 小时，超过日产能 ${check.capacity} 小时`,
          data: { date: check.date, capacity: check.capacity }
        };
      }

      const duplicate = store.rows.find(
        row =>
          row.workOrderNo === workOrderNo && row.id !== Number(payload.id || 0)
      );
      if (duplicate) {
        return {
          code: 4003,
          message: `工单 ${workOrderNo} 已经排在 ${duplicate.machine}（${duplicate.startDate} ~ ${duplicate.endDate}），一张工单不要重复排`,
          data: null
        };
      }

      if (payload.id) {
        const row = store.rows.find(item => item.id === Number(payload.id));
        if (!row) {
          return { code: 4001, message: "排程记录不存在", data: null };
        }
        Object.assign(row, {
          workOrderNo,
          productName: workOrder.productName,
          customer: workOrder.customer,
          machine,
          startDate,
          endDate,
          planQty,
          hours,
          note: payload.note || "",
          owner: payload.owner || row.owner
        });
        return { code: 0, message: "排程已更新", data: row };
      }

      const created: ScheduleEntry = {
        id: maxId() + 1,
        workOrderNo,
        productName: workOrder.productName,
        customer: workOrder.customer,
        machine,
        startDate,
        endDate,
        planQty,
        finishedQty: Number(workOrder.finishedQty || 0),
        hours,
        status: Number(workOrder.finishedQty || 0) > 0 ? "running" : "planned",
        note: payload.note || "",
        owner: payload.owner || workOrder.owner || "陈计划"
      };
      store.rows.unshift(created);
      return {
        code: 0,
        message: `已排到 ${machine}，${startDate} ~ ${endDate}，预计 ${hours} 小时`,
        data: created
      };
    }
  },
  {
    url: "/mes/schedule/delete",
    method: "post",
    response: ({ body }) => {
      ensureSeeded();
      const id = Number(body?.id);
      const index = store.rows.findIndex(item => item.id === id);
      if (index < 0) {
        return { code: 4001, message: "排程记录不存在", data: null };
      }
      const row = store.rows[index];
      if (row.status === "done") {
        return {
          code: 4002,
          message: "这单已经完工了，排程记录要留档，不能删",
          data: null
        };
      }
      store.rows.splice(index, 1);
      return { code: 0, message: "排程已取消", data: null };
    }
  }
]);
