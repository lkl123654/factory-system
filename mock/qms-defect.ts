import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { applyScrap, nowText } from "../mock-shared/erp-store";
import {
  defectRows,
  findDefect,
  inspectionRows,
  nextDefectId,
  registerDefects
} from "../mock-shared/qms-store";

export const defectCodePool = [
  "尺寸超差",
  "表面划伤",
  "毛刺未清",
  "装夹变形",
  "刀具磨损",
  "程序错误",
  "材料缺陷"
];

export const defectStatusPool = [
  { value: "open", label: "待处理", type: "danger" },
  { value: "processing", label: "处理中", type: "warning" },
  { value: "closed", label: "已关闭", type: "success" }
] as const;

/** 处理方式：报废会扣库存，返工/让步/退货不动账 */
export const processPool = [
  { value: "rework", label: "返工", deduct: false },
  { value: "concession", label: "让步接收", deduct: false },
  { value: "return", label: "退回供应商", deduct: false },
  { value: "scrap", label: "报废", deduct: true }
] as const;

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

const owners = ["李质检", "王品质", "张检验"];
const warehouses = ["原材料库 A", "成品库 C", "半成品库 B", "刀具库 D"];

function defectNo(index: number) {
  return `DP2026${pad(11 + (index % 2))}${pad((index % 28) + 1)}${pad(
    (index * 3) % 60
  )}`;
}

function buildDefect(index: number) {
  const material = [
    { code: "M-AL-7075-30", name: "7075 铝板", spec: "30×150×300" },
    { code: "M-ST-45-60", name: "45# 圆钢", spec: "Φ60×2000" },
    { code: "M-AL-6061-20", name: "6061 铝板", spec: "20×200×500" },
    { code: "M-SS-304-40", name: "304 不锈钢棒", spec: "Φ40×1000" }
  ][index % 4];
  const status = index < 6 ? "open" : index < 11 ? "processing" : "closed";
  const process =
    status === "open"
      ? ""
      : ["rework", "concession", "return", "scrap"][index % 4];
  const qty = [2, 3, 5, 8, 12, 1][index % 6];
  const day = pad((index % 28) + 1);
  return {
    id: index + 1,
    defectNo: defectNo(index),
    sourceType: index % 3 === 0 ? "inspection" : "report",
    sourceNo:
      index % 3 === 0
        ? `QC2026${pad(11 + (index % 2))}${pad((index % 26) + 1)}`
        : `RP2026${pad(11 + (index % 2))}${pad((index % 60) + 1)}`,
    materialCode: material.code,
    materialName: material.name,
    spec: material.spec,
    batchNo: `B2026${pad(11 + (index % 2))}${pad((index % 28) + 1)}-0${(index % 3) + 1}`,
    warehouse: warehouses[index % 4],
    qty,
    unit: index % 2 === 0 ? "件" : "支",
    defectCode: defectCodePool[index % defectCodePool.length],
    defectDesc: [
      "端面有明显刀纹，实测超差 0.03mm",
      "侧面运输过程磕碰划伤",
      "孔口毛刺未清干净",
      "装夹压力过大导致变形"
    ][index % 4],
    process,
    status,
    owner: status === "open" ? "" : owners[index % 3],
    createdAt: `2026-${pad(11 + (index % 2))}-${day} ${pad(8 + (index % 9))}:${pad((index * 7) % 60)}`,
    closedAt:
      status === "closed"
        ? `2026-${pad(11 + (index % 2))}-${day} ${pad(14 + (index % 6))}:${pad((index * 11) % 60)}`
        : "",
    remark: index % 5 === 0 ? "已通知生产班组，下批首件加严" : ""
  };
}

export const defects = registerDefects(
  Array.from({ length: 16 }, (_, i) => buildDefect(i))
);

function nextDefectNo() {
  const today = nowText().slice(0, 10).replace(/-/g, "");
  const prefix = `DP${today}`;
  const sameDay = defectRows().filter(item =>
    String(item.defectNo).startsWith(prefix)
  ).length;
  return `${prefix}${pad(sameDay + 1)}`;
}

export default defineFakeRoute([
  {
    url: "/qms/defect/list",
    method: "get",
    response: ({ query }) => {
      const keyword = String(query?.keyword || "").toLowerCase();
      const status = String(query?.status || "");
      const process = String(query?.process || "");
      const currentPage = Number(query?.currentPage || 1);
      const pageSize = Number(query?.pageSize || 10);
      let list = defectRows().slice();
      if (keyword) {
        list = list.filter(
          item =>
            item.defectNo.toLowerCase().includes(keyword) ||
            item.sourceNo.toLowerCase().includes(keyword) ||
            item.materialCode.toLowerCase().includes(keyword) ||
            item.materialName.toLowerCase().includes(keyword) ||
            item.batchNo.toLowerCase().includes(keyword)
        );
      }
      if (status) list = list.filter(item => item.status === status);
      if (process) list = list.filter(item => item.process === process);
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
    url: "/qms/defect/stats",
    method: "get",
    response: () => {
      const list = defectRows();
      const open = list.filter(item => item.status === "open").length;
      const processing = list.filter(
        item => item.status === "processing"
      ).length;
      const closed = list.filter(item => item.status === "closed").length;
      const scrapQty = list
        .filter(item => item.process === "scrap")
        .reduce((sum, item) => sum + Number(item.qty || 0), 0);
      const pendingQty = list
        .filter(item => item.status !== "closed")
        .reduce((sum, item) => sum + Number(item.qty || 0), 0);
      return {
        code: 0,
        message: "操作成功",
        data: {
          total: list.length,
          open,
          processing,
          closed,
          scrapQty,
          pendingQty
        }
      };
    }
  },
  {
    url: "/qms/defect/detail",
    method: "get",
    response: ({ query }) => {
      const row = findDefect(String(query?.id));
      if (!row) return { code: 4001, message: "单据不存在" };
      return { code: 0, message: "操作成功", data: row };
    }
  },
  {
    /** 新建/编辑：来源可以是检验单或报工记录，关联批次是追溯链的入口 */
    url: "/qms/defect/save",
    method: "post",
    response: ({ body }) => {
      if (!body?.materialCode) {
        return { code: 4001, message: "请选择不良物料" };
      }
      if (!body?.defectCode) {
        return { code: 4001, message: "必须选择不良代码，否则质量归因断了" };
      }
      const qty = Number(body.qty) || 0;
      if (qty <= 0) return { code: 4001, message: "不良数量必须大于 0" };
      if (body.id) {
        const row = findDefect(body.id);
        if (!row) return { code: 4001, message: "单据不存在" };
        if (row.status === "closed") {
          return { code: 4002, message: "已关闭的不良单不能再修改" };
        }
        Object.assign(row, body, { qty });
        return { code: 0, message: "已保存", data: row };
      }
      const created = {
        ...body,
        id: nextDefectId(),
        defectNo: nextDefectNo(),
        qty,
        process: "",
        status: "open",
        owner: "",
        createdAt: nowText(),
        closedAt: ""
      };
      defectRows().unshift(created);
      return { code: 0, message: "已创建不良品单", data: created };
    }
  },
  {
    /** 从检验单直接带出不良信息，省得质检员再抄一遍 */
    url: "/qms/defect/from-inspection",
    method: "post",
    response: ({ body }) => {
      const inspection = inspectionRows().find(
        item => item.id === Number(body?.id)
      );
      if (!inspection) return { code: 4001, message: "检验单不存在" };
      const ngQty = Number(inspection.ngQty || 0);
      if (ngQty <= 0) {
        return { code: 4003, message: "这张检验单没有不良品，无需开不良单" };
      }
      const created = {
        id: nextDefectId(),
        defectNo: nextDefectNo(),
        sourceType: "inspection",
        sourceNo: inspection.inspNo || inspection.inspectionNo,
        materialCode: inspection.materialCode,
        materialName: inspection.materialName,
        spec: inspection.spec,
        batchNo: inspection.batchNo,
        warehouse: inspection.warehouse || "原材料库 A",
        qty: ngQty,
        unit: inspection.unit || "件",
        defectCode: inspection.defectCode || "尺寸超差",
        defectDesc: `由检验单 ${inspection.inspNo || ""} 判定不良转入`,
        process: "",
        status: "open",
        owner: "",
        createdAt: nowText(),
        closedAt: "",
        remark: ""
      };
      defectRows().unshift(created);
      return { code: 0, message: "已生成不良品单", data: created };
    }
  },
  {
    /** 处理：返工/让步/退货只改状态，报废要先扣库存，扣不动就不许报废 */
    url: "/qms/defect/dispose",
    method: "post",
    response: ({ body }) => {
      const row = findDefect(body?.id);
      if (!row) return { code: 4001, message: "单据不存在" };
      if (row.status === "closed") {
        return { code: 4002, message: "已关闭的不良单不能再处理" };
      }
      const process = processPool.find(item => item.value === body?.process);
      if (!process) return { code: 4001, message: "请选择处理方式" };
      if (process.deduct) {
        const result = applyScrap({
          docNo: row.defectNo,
          materialCode: row.materialCode,
          batchNo: row.batchNo,
          warehouse: row.warehouse,
          qty: Number(row.qty) || 0,
          operator: body?.owner || "李质检"
        });
        if (!result.ok) return { code: 4006, message: result.message };
      }
      row.process = process.value;
      row.status = "processing";
      row.owner = body?.owner || row.owner || "李质检";
      row.remark = body?.remark ?? row.remark;
      return {
        code: 0,
        message: process.deduct
          ? `已按「${process.label}」处理，库存已扣减`
          : `已按「${process.label}」处理`,
        data: row
      };
    }
  },
  {
    url: "/qms/defect/close",
    method: "post",
    response: ({ body }) => {
      const row = findDefect(body?.id);
      if (!row) return { code: 4001, message: "单据不存在" };
      if (row.status === "closed") {
        return { code: 4002, message: "这张不良单已经关闭了" };
      }
      if (!row.process) {
        return {
          code: 4003,
          message: "先选处理方式再关闭，否则不知道这批货去哪了"
        };
      }
      row.status = "closed";
      row.closedAt = nowText();
      row.remark = body?.remark ?? row.remark;
      return { code: 0, message: "已关闭", data: row };
    }
  },
  {
    url: "/qms/defect/delete",
    method: "post",
    response: ({ body }) => {
      const row = findDefect(body?.id);
      if (!row) return { code: 4001, message: "单据不存在" };
      if (row.status !== "open") {
        return { code: 4002, message: "只有待处理的不良单可以删除" };
      }
      const index = defectRows().findIndex(item => item.id === row.id);
      defectRows().splice(index, 1);
      return { code: 0, message: "已删除" };
    }
  }
]);
