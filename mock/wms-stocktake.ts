import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { adjustStock, nowText, stockSnapshot } from "../mock-shared/erp-store";

/**
 * 库存盘点。
 *
 * 口径：
 * 1) 新建盘点单时拍快照（bookQty = 账面数量），之后账怎么变都不影响这张单；
 * 2) 实盘数量录入完才能提交，提交后不许再改；
 * 3) 审核时按「实盘 - 账面」调账：盘盈加、盘亏减，调减不能把库存调成负数；
 * 4) 每一次调整都写流水（单据类型「库存盘点」），台账上能查到是哪个盘点单调的。
 * 演示数据里的历史单据不重复调账，只有新审核的单子才会动库存。
 */
interface StockTakeItem {
  materialCode: string;
  materialName: string;
  spec: string;
  unit: string;
  warehouse: string;
  batchNo: string;
  location: string;
  bookQty: number;
  realQty: number | null;
  diff: number;
  reason: string;
}

interface StockTakeDoc {
  id: number;
  docNo: string;
  warehouse: string;
  takeDate: string;
  operator: string;
  status: "draft" | "pending" | "adjusted" | "void";
  items: StockTakeItem[];
  diffItemCount: number;
  gainQty: number;
  lossQty: number;
  remark: string;
  auditor: string;
  adjustTime: string;
  createdAt: string;
}

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

function buildItems(warehouse: string): StockTakeItem[] {
  return stockSnapshot(warehouse).map((row: any) => ({
    materialCode: row.materialCode,
    materialName: row.materialName,
    spec: row.spec,
    unit: row.unit,
    warehouse: row.warehouse,
    batchNo: row.batchNo,
    location: row.location,
    bookQty: row.bookQty,
    realQty: null,
    diff: 0,
    reason: ""
  }));
}

function summarize(items: StockTakeItem[]) {
  let diffItemCount = 0;
  let gainQty = 0;
  let lossQty = 0;
  items.forEach(item => {
    const diff = Number(item.diff) || 0;
    if (diff !== 0) diffItemCount += 1;
    if (diff > 0) gainQty += diff;
    if (diff < 0) lossQty += -diff;
  });
  return { diffItemCount, gainQty, lossQty };
}

function buildHistoryDoc(
  id: number,
  docNo: string,
  warehouse: string,
  takeDate: string,
  status: StockTakeDoc["status"],
  fillAll: boolean,
  seedLoss: number
): StockTakeDoc {
  const items = buildItems(warehouse).map((item, index) => {
    if (!fillAll) return item;
    // 历史单据：给前两行各造一点差异，其余照账面
    const diff = index === 0 ? 2 : index === 1 ? -seedLoss : 0;
    return {
      ...item,
      realQty: item.bookQty + diff,
      diff,
      reason:
        diff === 0 ? "" : diff > 0 ? "货架深处翻出未登记" : "账面少记一次领用"
    };
  });
  const summary = summarize(items);
  return {
    id,
    docNo,
    warehouse,
    takeDate,
    operator: "王仓库",
    status,
    items,
    ...summary,
    remark: "",
    auditor: status === "adjusted" ? "系统管理员" : "",
    adjustTime: status === "adjusted" ? `${takeDate} 17:20` : "",
    createdAt: `${takeDate} 09:00`
  };
}

export const stockTakes: StockTakeDoc[] = [
  buildHistoryDoc(
    1,
    "PD2026120101",
    "原材料库 A",
    "2026-11-28",
    "adjusted",
    true,
    1
  ),
  buildHistoryDoc(
    2,
    "PD2026120501",
    "刀具库 D",
    "2026-12-05",
    "pending",
    true,
    0
  ),
  buildHistoryDoc(
    3,
    "PD2026120901",
    "成品库 C",
    "2026-12-09",
    "draft",
    false,
    0
  )
];

function nextDocNo() {
  const day = nowText().slice(0, 10).replace(/-/g, "");
  const prefix = `PD${day}`;
  const sameDay = stockTakes.filter(doc => doc.docNo.startsWith(prefix)).length;
  return `${prefix}${pad(sameDay + 1)}`;
}

function findTake(id: string | number | undefined) {
  return stockTakes.find(doc => doc.id === Number(id));
}

export default defineFakeRoute([
  {
    url: "/wms/stocktake/list",
    method: "get",
    response: ({ query }) => {
      const keyword = String(query?.keyword || "").toLowerCase();
      const status = String(query?.status || "");
      const warehouse = String(query?.warehouse || "");
      const currentPage = Number(query?.currentPage || 1);
      const pageSize = Number(query?.pageSize || 10);
      let list = stockTakes.slice();
      if (keyword) {
        list = list.filter(
          doc =>
            doc.docNo.toLowerCase().includes(keyword) ||
            doc.operator.toLowerCase().includes(keyword)
        );
      }
      if (status) list = list.filter(doc => doc.status === status);
      if (warehouse) list = list.filter(doc => doc.warehouse === warehouse);
      const total = list.length;
      return {
        code: 0,
        message: "操作成功",
        data: {
          list: list
            .slice((currentPage - 1) * pageSize, currentPage * pageSize)
            .map(doc => ({
              id: doc.id,
              docNo: doc.docNo,
              warehouse: doc.warehouse,
              takeDate: doc.takeDate,
              operator: doc.operator,
              status: doc.status,
              itemCount: doc.items.length,
              diffItemCount: doc.diffItemCount,
              gainQty: doc.gainQty,
              lossQty: doc.lossQty,
              auditor: doc.auditor,
              adjustTime: doc.adjustTime,
              createdAt: doc.createdAt
            })),
          total,
          pageSize,
          currentPage
        }
      };
    }
  },
  {
    url: "/wms/stocktake/detail",
    method: "get",
    response: ({ query }) => {
      const doc = findTake(String(query?.id));
      if (!doc) return { code: 4001, message: "盘点单不存在" };
      return { code: 0, message: "操作成功", data: doc };
    }
  },
  {
    /** 新建时按仓库拍快照；编辑只能改表头与实盘数量，且只有草稿能改 */
    url: "/wms/stocktake/save",
    method: "post",
    response: ({ body }) => {
      if (body?.id) {
        const doc = findTake(body.id);
        if (!doc) return { code: 4001, message: "盘点单不存在" };
        if (doc.status !== "draft") {
          return { code: 4002, message: "只有草稿状态的盘点单可以修改" };
        }
        if (Array.isArray(body.items)) {
          doc.items = body.items.map((item: StockTakeItem) => {
            const realQty =
              item.realQty === null || item.realQty === undefined
                ? null
                : Number(item.realQty);
            return {
              ...item,
              realQty,
              diff: realQty === null ? 0 : realQty - Number(item.bookQty)
            };
          });
          Object.assign(doc, summarize(doc.items));
        }
        doc.remark = body.remark ?? doc.remark;
        doc.operator = body.operator || doc.operator;
        doc.takeDate = body.takeDate || doc.takeDate;
        return { code: 0, message: "已保存", data: doc };
      }
      const warehouse = body?.warehouse;
      if (!warehouse) return { code: 4001, message: "请选择要盘点的仓库" };
      const items = buildItems(warehouse);
      if (!items.length) {
        return { code: 4003, message: "这个仓库还没有库存，先入库再来盘点" };
      }
      const created: StockTakeDoc = {
        id: Math.max(...stockTakes.map(doc => doc.id), 0) + 1,
        docNo: nextDocNo(),
        warehouse,
        takeDate: body?.takeDate || nowText().slice(0, 10),
        operator: body?.operator || "王仓库",
        status: "draft",
        items,
        diffItemCount: 0,
        gainQty: 0,
        lossQty: 0,
        remark: body?.remark || "",
        auditor: "",
        adjustTime: "",
        createdAt: nowText()
      };
      stockTakes.unshift(created);
      return {
        code: 0,
        message: "盘点单已生成，请录入实盘数量",
        data: created
      };
    }
  },
  {
    url: "/wms/stocktake/submit",
    method: "post",
    response: ({ body }) => {
      const doc = findTake(body?.id);
      if (!doc) return { code: 4001, message: "盘点单不存在" };
      if (doc.status !== "draft") {
        return { code: 4002, message: "只有草稿状态的盘点单可以提交" };
      }
      const missing = doc.items.filter(
        item => item.realQty === null || item.realQty === undefined
      ).length;
      if (missing) {
        return {
          code: 4003,
          message: `还有 ${missing} 行没录实盘数量，盘完才能提交`
        };
      }
      doc.status = "pending";
      Object.assign(doc, summarize(doc.items));
      return { code: 0, message: "已提交，等待审核调账", data: doc };
    }
  },
  {
    /** 审核：按差异调账，任何一行调不动就整单不调（避免盘了一半） */
    url: "/wms/stocktake/audit",
    method: "post",
    response: ({ body }) => {
      const doc = findTake(body?.id);
      if (!doc) return { code: 4001, message: "盘点单不存在" };
      if (doc.status !== "pending") {
        return { code: 4002, message: "只有待审核的盘点单可以调账" };
      }
      const diffItems = doc.items.filter(item => Number(item.diff) !== 0);
      const blocking = diffItems.find(item => {
        const row = stockSnapshot(doc.warehouse).find(
          (item2: any) =>
            item2.materialCode === item.materialCode &&
            item2.batchNo === item.batchNo
        );
        const available = row ? Number(row.bookQty) : 0;
        return Number(item.diff) < 0 && available + Number(item.diff) < 0;
      });
      if (blocking) {
        return {
          code: 4006,
          message: `盘亏超过账面：${blocking.materialName}（批次 ${blocking.batchNo}）账面不足，请先核对`
        };
      }
      const failures: string[] = [];
      diffItems.forEach(item => {
        const result = adjustStock({
          docNo: doc.docNo,
          materialCode: item.materialCode,
          batchNo: item.batchNo,
          warehouse: doc.warehouse,
          diff: Number(item.diff),
          operator: body?.auditor || "系统管理员"
        });
        if (!result.ok) failures.push(result.message || item.materialCode);
      });
      if (failures.length) {
        return { code: 4006, message: failures.join("；") };
      }
      doc.status = "adjusted";
      doc.auditor = body?.auditor || "系统管理员";
      doc.adjustTime = nowText();
      Object.assign(doc, summarize(doc.items));
      return {
        code: 0,
        message: diffItems.length
          ? `已按 ${diffItems.length} 行差异调账`
          : "账实一致，无需调账",
        data: doc
      };
    }
  },
  {
    url: "/wms/stocktake/delete",
    method: "post",
    response: ({ body }) => {
      const doc = findTake(body?.id);
      if (!doc) return { code: 4001, message: "盘点单不存在" };
      if (doc.status !== "draft") {
        return { code: 4002, message: "只有草稿状态的盘点单可以删除" };
      }
      const index = stockTakes.findIndex(item => item.id === doc.id);
      stockTakes.splice(index, 1);
      return { code: 0, message: "已删除" };
    }
  }
]);
