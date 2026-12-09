import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { applyInbound, nowText } from "../mock-shared/erp-store";

/**
 * 入库单演示数据。核心约束（与 schema 设计一致）：
 * 1) 每行必须带批次号 batchNo，否则不允许入库；
 * 2) 状态流转 draft(草稿) -> pending(待检) -> stocked(已入库)，void(已作废) 为终态；
 * 3) 合格/待检/不良数量三栏分离，入库单是库存台账的唯一增项来源。
 */
function createRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const rand = createRandom(77003);
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)]!;
const int = (min: number, max: number) =>
  Math.floor(rand() * (max - min + 1)) + min;

const materials = [
  {
    code: "M-AL-6061-20",
    name: "6061 铝板",
    spec: "20×200×500",
    unit: "张",
    price: 186
  },
  {
    code: "M-AL-7075-30",
    name: "7075 铝板",
    spec: "30×150×300",
    unit: "张",
    price: 320
  },
  {
    code: "M-SS-304-40",
    name: "304 不锈钢棒",
    spec: "Φ40×1000",
    unit: "支",
    price: 268
  },
  {
    code: "M-ST-45-60",
    name: "45# 圆钢",
    spec: "Φ60×2000",
    unit: "支",
    price: 145
  },
  {
    code: "M-CU-H62-25",
    name: "H62 铜棒",
    spec: "Φ25×500",
    unit: "支",
    price: 96
  },
  {
    code: "M-PM-POM-50",
    name: "POM 板",
    spec: "10×500×1000",
    unit: "张",
    price: 158
  },
  {
    code: "P-KNIFE-16",
    name: "刀片 DCMT070204",
    spec: "涂层硬质合金",
    unit: "盒",
    price: 420
  },
  { code: "P-COOL-10", name: "切削液", spec: "20L/桶", unit: "桶", price: 380 }
];

const typePool = [
  "purchase",
  "purchase",
  "purchase",
  "finished",
  "finished",
  "outsource",
  "return",
  "gain"
] as const;

const statusPool = [
  "draft",
  "pending",
  "pending",
  "stocked",
  "stocked",
  "stocked",
  "void"
] as const;

const warehouses = ["原材料库 A", "半成品库 B", "成品库 C", "刀具库 D"];

const partners = [
  "宁波金属材料有限公司",
  "苏州铝业供应链",
  "江苏特钢集团",
  "昆山刀具贸易行",
  "内部车间-委外回厂",
  "常州表面处理厂"
];

const handlers = ["王仓库", "李仓管", "周统计", "吴主管"];

function pad(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

function buildInbound(index: number) {
  const type = typePool[index % typePool.length]!;
  const status = statusPool[index % statusPool.length]!;
  const itemCount = int(1, 4);
  const day = int(1, 28);
  const docDate = `2026-${pad(int(10, 12))}-${pad(day)}`;

  let totalQty = 0;
  let totalAmount = 0;
  const items = Array.from({ length: itemCount }, (_, i) => {
    const m = materials[(index + i) % materials.length]!;
    const qty = int(2, 40);
    const okQty = status === "stocked" ? qty - int(0, 1) : 0;
    const row = {
      id: index * 10 + i + 1,
      materialCode: m.code,
      materialName: m.name,
      spec: m.spec,
      unit: m.unit,
      batchNo: `B${docDate.replace(/-/g, "")}-${pad(i + 1)}`,
      qty,
      okQty,
      pendingQty: status === "pending" ? qty : 0,
      ngQty: status === "stocked" ? qty - okQty : 0,
      price: m.price,
      amount: qty * m.price,
      location: `${pick(["A", "B", "C", "D"])}-${pad(int(1, 24))}-${pad(int(1, 6))}`
    };
    totalQty += qty;
    totalAmount += row.amount;
    return row;
  });

  return {
    id: index + 1,
    docNo: `IN2026${pad(int(1, 12))}${pad(index + 1)}`,
    type,
    sourceNo:
      type === "finished"
        ? `WO2026${pad(int(1, 12))}${pad(int(1, 36))}`
        : type === "outsource"
          ? `OUT-SW-${pad(int(1, 30))}`
          : `PO-2026${pad(int(1, 80))}`,
    warehouse: type === "finished" ? "成品库 C" : pick(warehouses),
    partner: type === "finished" ? "内部生产" : pick(partners),
    handler: pick(handlers),
    docDate,
    status,
    auditor: status === "stocked" ? pick(["李质检", "陈质检"]) : "",
    auditTime:
      status === "stocked"
        ? `${docDate} ${pad(int(14, 18))}:${pad(int(0, 59))}`
        : "",
    remark:
      status === "void"
        ? "供应商来料数量不符，整单作废重开"
        : index % 5 === 0
          ? "需附材质证明书"
          : "",
    totalQty,
    totalAmount,
    items
  };
}

export const inboundDocs = Array.from({ length: 24 }, (_, i) =>
  buildInbound(i)
);

export default defineFakeRoute([
  {
    url: "/wms/inbound/list",
    method: "get",
    response: ({ query }) => {
      const {
        keyword = "",
        type = "",
        status = "",
        currentPage = 1,
        pageSize = 10
      } = query;
      let list = inboundDocs;
      if (keyword) {
        const k = String(keyword).toLowerCase();
        list = list.filter(
          r =>
            r.docNo.toLowerCase().includes(k) ||
            r.sourceNo.toLowerCase().includes(k) ||
            r.partner.toLowerCase().includes(k) ||
            r.items.some(
              it =>
                it.materialName.toLowerCase().includes(k) ||
                it.batchNo.toLowerCase().includes(k)
            )
        );
      }
      if (type) list = list.filter(r => r.type === type);
      if (status) list = list.filter(r => r.status === status);
      const total = list.length;
      const start = (Number(currentPage) - 1) * Number(pageSize);
      return {
        code: 0,
        message: "操作成功",
        data: {
          list: list.slice(start, start + Number(pageSize)),
          total,
          pageSize: Number(pageSize),
          currentPage: Number(currentPage)
        }
      };
    }
  },
  {
    url: "/wms/inbound/detail",
    method: "get",
    response: ({ query }) => {
      const row = inboundDocs.find(r => r.id === Number(query.id));
      if (!row) return { code: 4004, message: "入库单不存在", data: null };
      return { code: 0, message: "操作成功", data: row };
    }
  },
  {
    url: "/wms/inbound/save",
    method: "post",
    response: ({ body }) => {
      if (body?.id) {
        const row = inboundDocs.find(r => r.id === Number(body.id));
        if (!row) return { code: 4004, message: "入库单不存在", data: null };
        if (row.status !== "draft") {
          return { code: 4001, message: "只有草稿状态允许修改", data: null };
        }
        Object.assign(row, body, { id: row.id });
        return { code: 0, message: "修改成功", data: null };
      }
      const id = inboundDocs.reduce((m, r) => Math.max(m, r.id), 0) + 1;
      inboundDocs.unshift({
        ...body,
        id,
        docNo: `IN2026${pad(int(1, 12))}${pad(id)}`,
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
    url: "/wms/inbound/submit",
    method: "post",
    response: ({ body }) => {
      const row = inboundDocs.find(r => r.id === Number(body?.id));
      if (!row) return { code: 4004, message: "入库单不存在", data: null };
      if (row.status !== "draft") {
        return { code: 4001, message: "只有草稿状态允许提交待检", data: null };
      }
      if (row.items.some(it => !it.batchNo)) {
        return {
          code: 4002,
          message: "存在未填写批次号的明细行，不允许提交",
          data: null
        };
      }
      row.status = "pending";
      row.items.forEach(it => {
        it.pendingQty = it.qty;
        it.okQty = 0;
      });
      return { code: 0, message: "已提交待检", data: null };
    }
  },
  {
    url: "/wms/inbound/audit",
    method: "post",
    response: ({ body }) => {
      const row = inboundDocs.find(r => r.id === Number(body?.id));
      if (!row) return { code: 4004, message: "入库单不存在", data: null };
      if (row.status !== "pending") {
        return { code: 4001, message: "只有待检状态允许审核入库", data: null };
      }
      row.status = "stocked";
      row.auditor = "李质检";
      row.auditTime = nowText();
      row.items.forEach(it => {
        it.ngQty = 0;
        it.okQty = it.qty;
        it.pendingQty = 0;
      });
      // 入库审核是库存台账的唯一增项来源：审核通过立刻加账，并写一条流水
      applyInbound({
        docNo: row.docNo,
        docType: row.type,
        warehouse: row.warehouse,
        operator: row.auditor,
        time: row.auditTime,
        items: row.items.map(it => ({
          materialCode: it.materialCode,
          materialName: it.materialName,
          spec: it.spec,
          unit: it.unit,
          batchNo: it.batchNo,
          qty: it.qty,
          location: it.location
        }))
      });
      return { code: 0, message: "审核通过，已入库", data: null };
    }
  },
  {
    url: "/wms/inbound/delete",
    method: "post",
    response: ({ body }) => {
      const idx = inboundDocs.findIndex(r => r.id === Number(body?.id));
      if (idx > -1) {
        if (inboundDocs[idx]!.status !== "draft") {
          return { code: 4001, message: "只有草稿状态允许删除", data: null };
        }
        inboundDocs.splice(idx, 1);
      }
      return { code: 0, message: "删除成功", data: null };
    }
  }
]);
