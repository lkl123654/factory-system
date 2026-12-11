import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { nowText } from "../mock-shared/erp-store";
import { workOrderRows } from "../mock-shared/mes-store";

/**
 * 交接班记录。
 *
 * 车间是两班倒/三班倒，一张交接单要回答三个问题：
 * 1) 这一班干了多少（合格/不良），2) 哪些工单还在机上跑，3) 有没有设备异常和待办。
 * 所以提交（submit）不允许空单——空交接等于没交接，下一班要重新猜。
 */

export const shiftKeys = ["day", "middle", "night"] as const;

export const shiftLabel: Record<string, string> = {
  day: "白班",
  middle: "中班",
  night: "夜班"
};

const workshops = ["机加工一车间", "机加工二车间", "装配车间"];
const people = [
  "王组长",
  "李强",
  "张伟",
  "陈斌",
  "赵磊",
  "刘洋",
  "周国庆",
  "孙桂芳"
];

const issues = [
  "CNC-02 主轴异响，已报设备部",
  "TURN-01 刀塔定位偏 0.02，已重新对刀",
  "冷却液液位低，已补加",
  "气源压力不稳，影响装夹",
  "",
  "",
  ""
];

const todos = [
  "接班后先做 WO 首件送检",
  "继续加工剩余 60 件，注意刀具寿命",
  "下午 3 点前把机台清理干净等 5S 检查",
  "等生管确认程序版本后再开机",
  "",
  ""
];

const remarks = ["本班无安全事故", "客户催的急单已优先排", "", "", ""];

function createRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const rand = createRandom(20261212);

function pick<T>(list: T[]): T {
  return list[Math.floor(rand() * list.length)]!;
}

function int(min: number, max: number) {
  return Math.floor(rand() * (max - min + 1)) + min;
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export interface ShiftOrder {
  orderNo: string;
  productName: string;
  finished: number;
  qty: number;
  machine: string;
}

export interface ShiftDoc {
  id: number;
  docNo: string;
  handoverDate: string;
  shiftKey: string;
  workshop: string;
  giver: string;
  taker: string;
  status: "draft" | "submitted";
  okQty: number;
  ngQty: number;
  orders: ShiftOrder[];
  machineIssues: string;
  todo: string;
  remark: string;
  submittedAt: string;
  createdAt: string;
}

/** 从在制工单里挑几台作为「还在机上跑的活」 */
function pickOrders(): ShiftOrder[] {
  const running = workOrderRows().filter(
    row => row.status === "producing" || row.status === "dispatched"
  );
  const count = int(1, 3);
  const result: ShiftOrder[] = [];
  for (let i = 0; i < count && running.length; i++) {
    const row = running[(i * 3 + int(0, running.length - 1)) % running.length]!;
    result.push({
      orderNo: row.orderNo,
      productName: row.productName,
      finished: row.finishedQty,
      qty: row.qty,
      machine: row.machine
    });
  }
  return result;
}

function buildShift(index: number): ShiftDoc {
  const status = index % 4 === 3 ? "draft" : "submitted";
  const shiftKey = shiftKeys[index % shiftKeys.length]!;
  const day = 12 - Math.floor(index / 3);
  const handoverDate = `2026-12-${pad(Math.max(day, 1))}`;
  const giver = people[index % people.length]!;
  let taker = people[(index + 3) % people.length]!;
  if (taker === giver) taker = people[(index + 4) % people.length]!;
  const createdAt = `${handoverDate} ${shiftKey === "day" ? "16" : shiftKey === "middle" ? "23" : "07"}:${pad(int(0, 59))}`;

  return {
    id: index + 1,
    docNo: `SJ${handoverDate.replace(/-/g, "")}${pad(index + 1)}`,
    handoverDate,
    shiftKey,
    workshop: pick(workshops),
    giver,
    taker,
    status,
    okQty: status === "submitted" ? int(30, 180) : 0,
    ngQty: status === "submitted" && index % 3 === 0 ? int(1, 5) : 0,
    orders: status === "submitted" ? pickOrders() : [],
    machineIssues: pick(issues),
    todo: pick(todos),
    remark: pick(remarks),
    submittedAt: status === "submitted" ? `${createdAt}` : "",
    createdAt
  };
}

const docStore: { rows: ShiftDoc[] } =
  (globalThis as any).__CNC_SHIFT_STORE__ ||
  ((globalThis as any).__CNC_SHIFT_STORE__ = {
    rows: Array.from({ length: 12 }, (_, i) => buildShift(i))
  });

const docs = docStore.rows;

function maxId() {
  return docs.reduce((max, row) => Math.max(max, row.id), 0);
}

function nextNo() {
  return `SJ20261212${pad(maxId() + 1)}`;
}

/** 交接不能是空单：产量、在制工单、待办至少有一项 */
function isEmptyHandover(doc: Partial<ShiftDoc>) {
  const okQty = Number(doc.okQty) || 0;
  const ngQty = Number(doc.ngQty) || 0;
  const orders = Array.isArray(doc.orders) ? doc.orders : [];
  const todo = String(doc.todo || "").trim();
  return okQty + ngQty <= 0 && orders.length === 0 && !todo;
}

export default defineFakeRoute([
  {
    url: "/mes/shift/list",
    method: "get",
    response: ({ query }) => {
      const keyword = String(query.keyword || "").toLowerCase();
      const status = String(query.status || "");
      const shiftKey = String(query.shiftKey || "");
      const currentPage = Number(query.currentPage) || 1;
      const pageSize = Number(query.pageSize) || 10;

      let list = docs.slice().sort((a, b) => b.id - a.id);
      if (keyword) {
        list = list.filter(
          row =>
            row.docNo.toLowerCase().includes(keyword) ||
            row.workshop.toLowerCase().includes(keyword) ||
            row.giver.includes(keyword) ||
            row.taker.includes(keyword) ||
            row.orders.some(o => o.orderNo.toLowerCase().includes(keyword))
        );
      }
      if (status) list = list.filter(row => row.status === status);
      if (shiftKey) list = list.filter(row => row.shiftKey === shiftKey);

      const total = list.length;
      const start = (currentPage - 1) * pageSize;
      const page = list.slice(start, start + pageSize).map(row => ({
        ...row,
        orderCount: row.orders.length,
        shiftText: shiftLabel[row.shiftKey] || row.shiftKey
      }));

      return {
        code: 0,
        message: "操作成功",
        data: { list: page, total, pageSize, currentPage }
      };
    }
  },
  {
    url: "/mes/shift/detail",
    method: "get",
    response: ({ query }) => {
      const row = docs.find(item => String(item.id) === String(query.id));
      if (!row) return { code: 4001, message: "交接单不存在", data: null };
      return {
        code: 0,
        message: "操作成功",
        data: { ...row, shiftText: shiftLabel[row.shiftKey] || row.shiftKey }
      };
    }
  },
  {
    url: "/mes/shift/save",
    method: "post",
    response: ({ body }) => {
      const form = body || {};
      if (
        !form.handoverDate ||
        !form.shiftKey ||
        !form.workshop ||
        !form.giver ||
        !form.taker
      ) {
        return {
          code: 4001,
          message: "日期、班次、车间、交班人、接班人都是必填",
          data: null
        };
      }
      if (form.giver === form.taker) {
        return {
          code: 4002,
          message: "交班人和接班人是同一个人，换个人签",
          data: null
        };
      }

      if (form.id) {
        const row = docs.find(item => item.id === Number(form.id));
        if (!row) return { code: 4001, message: "交接单不存在", data: null };
        if (row.status !== "draft") {
          return {
            code: 4003,
            message: "已提交的交接单不能再改，要调整请让接班人新开一张",
            data: null
          };
        }
        Object.assign(row, {
          handoverDate: form.handoverDate,
          shiftKey: form.shiftKey,
          workshop: form.workshop,
          giver: form.giver,
          taker: form.taker,
          okQty: Number(form.okQty) || 0,
          ngQty: Number(form.ngQty) || 0,
          orders: Array.isArray(form.orders) ? form.orders : row.orders,
          machineIssues: form.machineIssues || "",
          todo: form.todo || "",
          remark: form.remark || ""
        });
        return { code: 0, message: "已保存", data: { id: row.id } };
      }

      const doc: ShiftDoc = {
        id: maxId() + 1,
        docNo: nextNo(),
        handoverDate: form.handoverDate,
        shiftKey: form.shiftKey,
        workshop: form.workshop,
        giver: form.giver,
        taker: form.taker,
        status: "draft",
        okQty: Number(form.okQty) || 0,
        ngQty: Number(form.ngQty) || 0,
        orders: Array.isArray(form.orders) ? form.orders : [],
        machineIssues: form.machineIssues || "",
        todo: form.todo || "",
        remark: form.remark || "",
        submittedAt: "",
        createdAt: nowText()
      };
      docs.unshift(doc);
      return { code: 0, message: "交接单已创建", data: { id: doc.id } };
    }
  },
  {
    url: "/mes/shift/submit",
    method: "post",
    response: ({ body }) => {
      const row = docs.find(item => item.id === Number(body?.id));
      if (!row) return { code: 4001, message: "交接单不存在", data: null };
      if (row.status !== "draft") {
        return { code: 4003, message: "这张交接单已经提交过了", data: null };
      }
      if (!row.taker) {
        return { code: 4001, message: "还没填接班人", data: null };
      }
      if (isEmptyHandover(row)) {
        return {
          code: 4004,
          message: "交接不能是空单：至少填本班产量、在制工单、待办事项中的一项",
          data: null
        };
      }
      row.status = "submitted";
      row.submittedAt = nowText();
      return {
        code: 0,
        message: "已交班，接班人登录后能看到这张单",
        data: null
      };
    }
  },
  {
    url: "/mes/shift/delete",
    method: "post",
    response: ({ body }) => {
      const index = docs.findIndex(item => item.id === Number(body?.id));
      if (index === -1) {
        return { code: 4001, message: "交接单不存在", data: null };
      }
      if (docs[index]!.status !== "draft") {
        return {
          code: 4003,
          message: "已提交的交接单是生产记录，不能删除",
          data: null
        };
      }
      docs.splice(index, 1);
      return { code: 0, message: "删除成功", data: null };
    }
  }
]);
