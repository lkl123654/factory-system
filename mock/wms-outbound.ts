import { defineFakeRoute } from "vite-plugin-fake-server/client";
import {
  applyOutbound,
  checkOutbound,
  nowText,
  queryStock,
  stockRows
} from "../mock-shared/erp-store";

/**
 * 出库单演示数据。核心约束（与 schema 设计一致）：
 * 1) 出库必须有批次号，按批次出库，否则追溯不到；
 * 2) 状态流转 draft(草稿) -> pending(待出库) -> outed(已出库)，void(已作废) 为终态；
 * 3) 出库审核时才扣库存，且先校验可用量，不足整单拒绝（不做负库存）。
 */

function createRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const rand = createRandom(88301);
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)]!;
const int = (min: number, max: number) =>
  Math.floor(rand() * (max - min + 1)) + min;
const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

const typePool = [
  { value: "issue", label: "生产领料", tag: "primary" },
  { value: "sale", label: "销售发货", tag: "success" },
  { value: "scrap", label: "报废出库", tag: "danger" },
  { value: "transfer", label: "调拨出库", tag: "warning" },
  { value: "return", label: "退货出库", tag: "info" }
];

const statusPool = [
  { value: "draft", label: "草稿", tag: "info" },
  { value: "pending", label: "待出库", tag: "warning" },
  { value: "outed", label: "已出库", tag: "success" },
  { value: "void", label: "已作废", tag: "danger" }
];

const receivers = ["赵领料", "钱调度", "孙发货", "李维修"];
const depts = ["机加工一车间", "机加工二车间", "装配车间", "销售部", "设备科"];

/** 出库明细只从有库存的批次里选，保证演示数据不会一上来就缺料 */
function buildItems(count: number) {
  const items: any[] = [];
  const used = new Set<string>();
  for (let i = 0; i < count; i++) {
    let row = pick(stockRows);
    let guard = 0;
    while (
      (used.has(row.materialCode + row.batchNo) || row.qty <= 1) &&
      guard < 20
    ) {
      row = pick(stockRows);
      guard++;
    }
    used.add(row.materialCode + row.batchNo);
    const qty = Math.max(1, Math.min(int(1, 8), row.qty));
    const price = int(80, 420);
    items.push({
      id: i + 1,
      materialCode: row.materialCode,
      materialName: row.materialName,
      spec: row.spec,
      unit: row.unit,
      batchNo: row.batchNo,
      location: row.location,
      qty,
      price,
      amount: qty * price
    });
  }
  return items;
}

export const outboundDocs = Array.from({ length: 22 }, (_, i) => {
  const status =
    i < 2 ? "draft" : i < 5 ? "pending" : i < 20 ? "outed" : "void";
  const items = buildItems(int(1, 3));
  const totalQty = items.reduce((s, it) => s + it.qty, 0);
  const totalAmount = items.reduce((s, it) => s + it.amount, 0);
  const month = int(10, 12);
  const day = int(1, 28);
  return {
    id: i + 1,
    docNo: `OT2026${pad(month)}${pad(day)}${pad(i + 1)}`,
    type: pick(typePool).value,
    sourceNo: `WO2026${pad(int(1, 12))}${pad(int(10, 28))}`,
    warehouse: items[0]!.warehouse || pick(stockRows).warehouse,
    receiver: pick(receivers),
    dept: pick(depts),
    docDate: `2026-${pad(month)}-${pad(day)}`,
    status,
    handler: "赵领料",
    auditor: status === "outed" ? "吴主管" : "",
    auditTime: status === "outed" ? `2026-${pad(month)}-${pad(day)} 16:20` : "",
    remark: "",
    totalQty,
    totalAmount,
    items
  } as any;
});

export default defineFakeRoute([
  {
    url: "/wms/outbound/list",
    method: "get",
    response: ({ query }) => {
      const currentPage = Number(query?.currentPage || 1);
      const pageSize = Number(query?.pageSize || 10);
      const keyword = String(query?.keyword || "").toLowerCase();
      const type = String(query?.type || "");
      const status = String(query?.status || "");
      let list = outboundDocs.slice();
      if (keyword) {
        list = list.filter(
          (r: any) =>
            r.docNo.toLowerCase().includes(keyword) ||
            r.sourceNo.toLowerCase().includes(keyword) ||
            r.receiver.includes(keyword) ||
            r.dept.includes(keyword)
        );
      }
      if (type) list = list.filter((r: any) => r.type === type);
      if (status) list = list.filter((r: any) => r.status === status);
      const total = list.length;
      return {
        code: 0,
        message: "操作成功",
        data: {
          list: list.slice(
            (currentPage - 1) * pageSize,
            currentPage * pageSize
          ),
          total,
          pageSize,
          currentPage
        }
      };
    }
  },
  {
    url: "/wms/outbound/types",
    method: "get",
    response: () => ({
      code: 0,
      message: "操作成功",
      data: { typePool, statusPool }
    })
  },
  {
    url: "/wms/outbound/stock-options",
    method: "get",
    response: ({ query }) => {
      const warehouse = String(query?.warehouse || "");
      const list = queryStock({ warehouse: warehouse || undefined })
        .filter(row => row.qty > 0)
        .map(row => ({
          value: `${row.materialCode}|${row.batchNo}`,
          materialCode: row.materialCode,
          materialName: row.materialName,
          spec: row.spec,
          unit: row.unit,
          batchNo: row.batchNo,
          warehouse: row.warehouse,
          location: row.location,
          available: row.qty,
          label: `${row.materialCode} ${row.materialName} / 批次 ${row.batchNo}（可用 ${row.qty}${row.unit}）`
        }));
      return { code: 0, message: "操作成功", data: list };
    }
  },
  {
    url: "/wms/outbound/detail",
    method: "get",
    response: ({ query }) => {
      const row = outboundDocs.find(r => r.id === Number(query?.id));
      if (!row) return { code: 4004, message: "出库单不存在", data: null };
      return { code: 0, message: "操作成功", data: row };
    }
  },
  {
    url: "/wms/outbound/save",
    method: "post",
    response: ({ body }) => {
      if (body?.id) {
        const row = outboundDocs.find(r => r.id === Number(body.id));
        if (!row) return { code: 4004, message: "出库单不存在", data: null };
        if (row.status !== "draft") {
          return { code: 4001, message: "只有草稿状态允许修改", data: null };
        }
        Object.assign(row, body, { id: row.id });
        return { code: 0, message: "修改成功", data: null };
      }
      const id = outboundDocs.reduce((m, r) => Math.max(m, r.id), 0) + 1;
      outboundDocs.unshift({
        ...body,
        id,
        docNo: `OT2026${pad(int(1, 12))}${pad(int(1, 28))}${pad(id)}`,
        status: "draft",
        auditor: "",
        auditTime: "",
        totalQty: (body.items ?? []).reduce(
          (s: number, it: any) => s + Number(it.qty || 0),
          0
        ),
        totalAmount: (body.items ?? []).reduce(
          (s: number, it: any) => s + Number(it.amount || 0),
          0
        )
      } as any);
      return { code: 0, message: "新增成功", data: null };
    }
  },
  {
    url: "/wms/outbound/submit",
    method: "post",
    response: ({ body }) => {
      const row = outboundDocs.find(r => r.id === Number(body?.id));
      if (!row) return { code: 4004, message: "出库单不存在", data: null };
      if (row.status !== "draft") {
        return { code: 4001, message: "只有草稿状态允许提交", data: null };
      }
      if (!row.items.length) {
        return { code: 4002, message: "出库明细为空，不允许提交", data: null };
      }
      if (row.items.some((it: any) => !it.batchNo)) {
        return {
          code: 4002,
          message: "存在未填写批次号的明细行，不允许提交",
          data: null
        };
      }
      const shortages = checkOutbound({
        warehouse: row.warehouse,
        items: row.items.map((it: any) => ({
          materialCode: it.materialCode,
          materialName: it.materialName,
          spec: it.spec,
          unit: it.unit,
          batchNo: it.batchNo,
          qty: it.qty
        }))
      });
      if (shortages.length) {
        const first = shortages[0]!;
        return {
          code: 4006,
          message: `库存不足：${first.materialName}（批次 ${first.batchNo}）需要 ${first.request}，可用 ${first.available}`,
          data: { shortages }
        };
      }
      row.status = "pending";
      return { code: 0, message: "已提交待出库", data: null };
    }
  },
  {
    url: "/wms/outbound/audit",
    method: "post",
    response: ({ body }) => {
      const row = outboundDocs.find(r => r.id === Number(body?.id));
      if (!row) return { code: 4004, message: "出库单不存在", data: null };
      if (row.status !== "pending") {
        return {
          code: 4001,
          message: "只有待出库状态允许审核出库",
          data: null
        };
      }
      const result = applyOutbound({
        docNo: row.docNo,
        docType: row.type,
        warehouse: row.warehouse,
        operator: String(body?.operator || "吴主管"),
        items: row.items.map((it: any) => ({
          materialCode: it.materialCode,
          materialName: it.materialName,
          spec: it.spec,
          unit: it.unit,
          batchNo: it.batchNo,
          qty: it.qty,
          location: it.location
        }))
      });
      if (!result.ok) {
        const first = result.shortages[0]!;
        return {
          code: 4006,
          message: `库存不足，无法出库：${first.materialName}（批次 ${first.batchNo}）需要 ${first.request}，可用 ${first.available}`,
          data: { shortages: result.shortages }
        };
      }
      row.status = "outed";
      row.auditor = String(body?.operator || "吴主管");
      row.auditTime = nowText();
      return { code: 0, message: "审核通过，已出库", data: null };
    }
  },
  {
    url: "/wms/outbound/delete",
    method: "post",
    response: ({ body }) => {
      const idx = outboundDocs.findIndex(r => r.id === Number(body?.id));
      if (idx > -1) {
        if (outboundDocs[idx]!.status !== "draft") {
          return { code: 4001, message: "只有草稿状态允许删除", data: null };
        }
        outboundDocs.splice(idx, 1);
      }
      return { code: 0, message: "删除成功", data: null };
    }
  }
]);
