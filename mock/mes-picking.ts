import { defineFakeRoute } from "vite-plugin-fake-server/client";
import {
  applyOutbound,
  checkOutbound,
  nowText,
  stockSnapshot
} from "../mock-shared/erp-store";
import { workOrderRows } from "../mock-shared/mes-store";

/**
 * 车间领料单。
 *
 * 领料本质是一种出库，但它发生在车间，动机是「工单要开工了」，所以单据上必须挂工单号：
 * 没有工单号，料领出去就变成「不明去向」，成本摊不到产品上，追溯也断在这一步。
 *
 * 库存只有一条路径被扣：领料单「发料」（issue）时调 erp-store.applyOutbound，
 * 与出库单审核走同一套校验——不够就不发，绝不出现负库存。
 */

export interface PickingItem {
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  batchNo: string;
  warehouse: string;
  location: string;
  qty: number;
}

export interface PickingDoc {
  id: number;
  docNo: string;
  workOrderNo: string;
  productName: string;
  workshop: string;
  picker: string;
  pickDate: string;
  status: "draft" | "pending" | "issued" | "void";
  items: PickingItem[];
  totalQty: number;
  remark: string;
  auditor: string;
  issueTime: string;
  createdAt: string;
}

const workshops = ["机加工一车间", "机加工二车间", "装配车间"];
const pickers = ["王组长", "李强", "张伟", "陈斌", "赵磊", "刘洋"];

function createRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const rand = createRandom(20261213);

function pick<T>(list: T[]): T {
  return list[Math.floor(rand() * list.length)]!;
}

function int(min: number, max: number) {
  return Math.floor(rand() * (max - min + 1)) + min;
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function buildItems(count: number, maxQty: number): PickingItem[] {
  const available = stockSnapshot().filter(
    row => row.bookQty > 0 && row.warehouse !== "成品库 C"
  );
  const result: PickingItem[] = [];
  const used = new Set<string>();
  for (let i = 0; i < count; i++) {
    const row =
      available[(i * 3 + int(0, available.length - 1)) % available.length]!;
    const key = `${row.materialCode}|${row.batchNo}`;
    if (used.has(key)) continue;
    used.add(key);
    const qty = Math.min(int(1, maxQty), Math.max(1, row.bookQty));
    result.push({
      materialCode: row.materialCode,
      materialName: row.materialName,
      spec: row.spec,
      unit: row.unit,
      batchNo: row.batchNo,
      warehouse: row.warehouse,
      location: row.location,
      qty
    });
  }
  return result;
}

function buildPicking(index: number): PickingDoc {
  const orders = workOrderRows();
  const order = orders[(index * 5 + 3) % Math.max(orders.length, 1)]!;
  const status: PickingDoc["status"] =
    index % 5 === 0
      ? "draft"
      : index % 5 === 1 || index % 5 === 2
        ? "pending"
        : "issued";
  const items =
    status === "draft" ? buildItems(int(0, 2), 4) : buildItems(int(1, 3), 3);
  const day = 12 - Math.floor(index / 4);
  const pickDate = `2026-12-${pad(Math.max(day, 1))}`;
  const createdAt = `${pickDate} ${pad(int(7, 15))}:${pad(int(0, 59))}`;
  const totalQty = items.reduce((sum, item) => sum + item.qty, 0);

  return {
    id: index + 1,
    docNo: `LL${pickDate.replace(/-/g, "")}${pad(index + 1)}`,
    workOrderNo: order?.orderNo ?? "WO202612001",
    productName: order?.productName ?? "6061 铝板安装支架",
    workshop: pick(workshops),
    picker: pick(pickers),
    pickDate,
    status,
    items,
    totalQty,
    remark: index % 3 === 0 ? "急单，优先发料" : "",
    auditor: status === "issued" ? "王仓库" : "",
    issueTime: status === "issued" ? createdAt : "",
    createdAt
  };
}

const docStore: { rows: PickingDoc[] } =
  (globalThis as any).__CNC_PICKING_STORE__ ||
  ((globalThis as any).__CNC_PICKING_STORE__ = {
    rows: Array.from({ length: 11 }, (_, i) => buildPicking(i))
  });

const docs = docStore.rows;

function maxId() {
  return docs.reduce((max, row) => Math.max(max, row.id), 0);
}

const statusLabel: Record<string, string> = {
  draft: "草稿",
  pending: "待发料",
  issued: "已发料",
  void: "已作废"
};

/** 发料前的统一校验，submit 与 issue 共用一套口径 */
function validateItems(items: PickingItem[]) {
  if (!items.length) {
    return {
      ok: false,
      code: 4002,
      message: "领料单没有明细，先把要用的料选上"
    };
  }
  const noBatch = items.find(item => !item.batchNo);
  if (noBatch) {
    return {
      ok: false,
      code: 4003,
      message: `「${noBatch.materialName}」没选批次，领料必须按批次，否则追溯断链`
    };
  }
  const badQty = items.find(item => !(Number(item.qty) > 0));
  if (badQty) {
    return {
      ok: false,
      code: 4003,
      message: `「${badQty.materialName}」数量必须大于 0`
    };
  }
  return { ok: true as const };
}

export default defineFakeRoute([
  {
    url: "/mes/picking/list",
    method: "get",
    response: ({ query }) => {
      const keyword = String(query.keyword || "").toLowerCase();
      const status = String(query.status || "");
      const workshop = String(query.workshop || "");
      const currentPage = Number(query.currentPage) || 1;
      const pageSize = Number(query.pageSize) || 10;

      let list = docs.slice().sort((a, b) => b.id - a.id);
      if (keyword) {
        list = list.filter(
          row =>
            row.docNo.toLowerCase().includes(keyword) ||
            row.workOrderNo.toLowerCase().includes(keyword) ||
            row.productName.toLowerCase().includes(keyword) ||
            row.picker.includes(keyword) ||
            row.items.some(item => item.materialName.includes(keyword))
        );
      }
      if (status) list = list.filter(row => row.status === status);
      if (workshop) list = list.filter(row => row.workshop === workshop);

      const total = list.length;
      const start = (currentPage - 1) * pageSize;
      const page = list.slice(start, start + pageSize).map(row => ({
        ...row,
        itemCount: row.items.length,
        statusText: statusLabel[row.status] || row.status
      }));

      return {
        code: 0,
        message: "操作成功",
        data: { list: page, total, pageSize, currentPage }
      };
    }
  },
  {
    url: "/mes/picking/detail",
    method: "get",
    response: ({ query }) => {
      const row = docs.find(item => String(item.id) === String(query.id));
      if (!row) return { code: 4001, message: "领料单不存在", data: null };
      return {
        code: 0,
        message: "操作成功",
        data: { ...row, statusText: statusLabel[row.status] || row.status }
      };
    }
  },
  {
    /** 选料下拉：只给有库存的批次，并把可用数量带给前端做即时校验 */
    url: "/mes/picking/stock-options",
    method: "get",
    response: ({ query }) => {
      const warehouse = String(query.warehouse || "");
      const keyword = String(query.keyword || "").toLowerCase();
      let list = stockSnapshot(warehouse || undefined).filter(
        row => row.bookQty > 0 && row.warehouse !== "成品库 C"
      );
      if (keyword) {
        list = list.filter(
          row =>
            row.materialCode.toLowerCase().includes(keyword) ||
            row.materialName.toLowerCase().includes(keyword) ||
            row.batchNo.toLowerCase().includes(keyword)
        );
      }
      return {
        code: 0,
        message: "操作成功",
        data: list.map(row => ({
          materialCode: row.materialCode,
          materialName: row.materialName,
          spec: row.spec,
          unit: row.unit,
          warehouse: row.warehouse,
          batchNo: row.batchNo,
          location: row.location,
          available: row.bookQty
        }))
      };
    }
  },
  {
    url: "/mes/picking/save",
    method: "post",
    response: ({ body }) => {
      const form = body || {};
      if (
        !form.workOrderNo ||
        !form.picker ||
        !form.pickDate ||
        !form.workshop
      ) {
        return {
          code: 4001,
          message: "工单号、车间、领料人、领料日期都是必填",
          data: null
        };
      }
      const items: PickingItem[] = Array.isArray(form.items) ? form.items : [];
      const totalQty = items.reduce(
        (sum, item) => sum + (Number(item.qty) || 0),
        0
      );

      if (form.id) {
        const row = docs.find(item => item.id === Number(form.id));
        if (!row) return { code: 4001, message: "领料单不存在", data: null };
        if (row.status !== "draft") {
          return {
            code: 4003,
            message: `只有草稿能改，这张单现在是「${statusLabel[row.status]}」`,
            data: null
          };
        }
        Object.assign(row, {
          workOrderNo: form.workOrderNo,
          productName: form.productName || row.productName,
          workshop: form.workshop,
          picker: form.picker,
          pickDate: form.pickDate,
          items,
          totalQty,
          remark: form.remark || ""
        });
        return { code: 0, message: "已保存", data: { id: row.id } };
      }

      const doc: PickingDoc = {
        id: maxId() + 1,
        docNo: `LL20261212${pad(maxId() + 1)}`,
        workOrderNo: form.workOrderNo,
        productName: form.productName || "",
        workshop: form.workshop,
        picker: form.picker,
        pickDate: form.pickDate,
        status: "draft",
        items,
        totalQty,
        remark: form.remark || "",
        auditor: "",
        issueTime: "",
        createdAt: nowText()
      };
      docs.unshift(doc);
      return { code: 0, message: "领料单已创建", data: { id: doc.id } };
    }
  },
  {
    url: "/mes/picking/submit",
    method: "post",
    response: ({ body }) => {
      const row = docs.find(item => item.id === Number(body?.id));
      if (!row) return { code: 4001, message: "领料单不存在", data: null };
      if (row.status !== "draft") {
        return {
          code: 4002,
          message: `只有草稿能提交，这张单现在是「${statusLabel[row.status]}」`,
          data: null
        };
      }
      const check = validateItems(row.items);
      if (!check.ok)
        return { code: check.code, message: check.message, data: null };

      const shortages = row.items
        .map(item => ({
          warehouse: item.warehouse,
          item
        }))
        .flatMap(({ warehouse, item }) =>
          checkOutbound({ warehouse, items: [item] }).map(short => ({
            materialName: item.materialName,
            request: short.request,
            available: short.available
          }))
        );
      if (shortages.length) {
        return {
          code: 4006,
          message: `库存不足：${shortages
            .map(
              short =>
                `${short.materialName} 需要 ${short.request}，可用 ${short.available}`
            )
            .join("；")}`,
          data: { shortages }
        };
      }

      row.status = "pending";
      return { code: 0, message: "已提交，等仓库发料", data: null };
    }
  },
  {
    url: "/mes/picking/issue",
    method: "post",
    response: ({ body }) => {
      const row = docs.find(item => item.id === Number(body?.id));
      if (!row) return { code: 4001, message: "领料单不存在", data: null };
      if (row.status !== "pending") {
        return {
          code: 4002,
          message: `只有待发料的单子能发料，现在是「${statusLabel[row.status]}」`,
          data: null
        };
      }

      // 一张领料单可能跨多个仓库取料，逐仓库扣账
      const warehouses = Array.from(
        new Set(row.items.map(item => item.warehouse))
      );
      const failed: string[] = [];
      warehouses.forEach(warehouse => {
        const items = row.items.filter(item => item.warehouse === warehouse);
        const result = applyOutbound({
          docNo: row.docNo,
          docType: "生产领料",
          warehouse,
          items,
          operator: row.auditor || body?.operator || "仓库",
          time: nowText()
        });
        if (!result.ok) {
          result.shortages.forEach(short => {
            failed.push(
              `${short.materialName}（批次 ${short.batchNo}）需要 ${short.request}，可用 ${short.available}`
            );
          });
        }
      });

      if (failed.length) {
        return {
          code: 4006,
          message: `库存不足，整单未发料：${failed.join("；")}`,
          data: { shortages: failed }
        };
      }

      row.status = "issued";
      row.auditor = String(body?.operator || "王仓库");
      row.issueTime = nowText();
      return {
        code: 0,
        message: `已发料，${row.totalQty} 件已写入库存流水`,
        data: null
      };
    }
  },
  {
    url: "/mes/picking/delete",
    method: "post",
    response: ({ body }) => {
      const index = docs.findIndex(item => item.id === Number(body?.id));
      if (index === -1) {
        return { code: 4001, message: "领料单不存在", data: null };
      }
      if (docs[index]!.status !== "draft") {
        return {
          code: 4003,
          message: "已提交或已发料的领料单是生产凭证，不能删除",
          data: null
        };
      }
      docs.splice(index, 1);
      return { code: 0, message: "删除成功", data: null };
    }
  }
]);
