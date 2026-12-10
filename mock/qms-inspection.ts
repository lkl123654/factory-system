import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { registerInspections } from "../mock-shared/qms-store";
import { stockSnapshot } from "../mock-shared/erp-store";

/**
 * 检验单演示数据。判定口径：
 * 1) 状态流转 draft(草稿) -> waiting(待检验) -> passed(合格)/failed(不合格)；
 * 2) 判定不合格必须有不良代码或不良描述，否则良率归因不了；
 * 3) 检验单只做质量记录，不动库存——库存增减只认入库/出库审核，
 *    这样不会出现「检验合格入库一次、仓库审核又入库一次」的重复加账。
 */
function createRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const rand = createRandom(55127);
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)]!;
const int = (min: number, max: number) =>
  Math.floor(rand() * (max - min + 1)) + min;
const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

export const sourceTypes = [
  { value: "incoming", label: "来料检验", tag: "primary" },
  { value: "first", label: "首件检验", tag: "warning" },
  { value: "patrol", label: "巡检", tag: "info" },
  { value: "final", label: "成品终检", tag: "success" }
];

export const inspStatusPool = [
  { value: "draft", label: "草稿", tag: "info" },
  { value: "waiting", label: "待检验", tag: "warning" },
  { value: "passed", label: "合格", tag: "success" },
  { value: "failed", label: "不合格", tag: "danger" }
];

export const defectCodes = [
  "尺寸超差",
  "表面划伤",
  "毛刺未清",
  "装夹变形",
  "刀具磨损",
  "材料缺陷",
  "其他"
];

/**
 * 检验的物料直接从库存账本里取，这样「检验发现不良 → 报废扣库存 → 批次追溯」
 * 用的是同一个批次号，不会出现检验单挂着一个账本里不存在的批次。
 */
const materials = stockSnapshot().map(row => ({
  code: row.materialCode,
  name: row.materialName,
  spec: row.spec,
  unit: row.unit,
  warehouse: row.warehouse,
  batchNo: row.batchNo
}));

const inspectors = ["李质检", "张检验", "王品质"];

export const inspections = registerInspections(
  Array.from({ length: 26 }, (_, i) => {
    const material = pick(materials);
    const sourceType = pick(sourceTypes).value;
    const status =
      i < 2 ? "draft" : i < 5 ? "waiting" : i < 21 ? "passed" : "failed";
    const qty = int(20, 300);
    const ngQty =
      status === "failed" ? int(1, Math.max(1, Math.floor(qty * 0.08))) : 0;
    const month = int(10, 12);
    const day = int(1, 28);
    return {
      id: i + 1,
      inspNo: `QC2026${pad(month)}${pad(day)}${pad(i + 1)}`,
      sourceType,
      sourceNo:
        sourceType === "incoming"
          ? `IN2026${pad(month)}${pad(day)}${pad(int(1, 9))}`
          : `WO2026${pad(int(1, 12))}${pad(int(10, 28))}`,
      materialCode: material.code,
      materialName: material.name,
      spec: material.spec,
      unit: material.unit,
      warehouse: material.warehouse,
      batchNo: material.batchNo,
      qty,
      sampleQty: Math.max(3, Math.floor(qty * 0.1)),
      okQty: qty - ngQty,
      ngQty,
      defectCode: ngQty ? pick(defectCodes) : "",
      inspector: status === "waiting" ? "" : pick(inspectors),
      inspTime:
        status === "draft" || status === "waiting"
          ? ""
          : `2026-${pad(month)}-${pad(day)} ${pad(int(8, 18))}:${pad(int(0, 59))}`,
      status,
      remark: ""
    } as any;
  })
);

export default defineFakeRoute([
  {
    url: "/qms/inspection/list",
    method: "get",
    response: ({ query }) => {
      const currentPage = Number(query?.currentPage || 1);
      const pageSize = Number(query?.pageSize || 10);
      const keyword = String(query?.keyword || "").toLowerCase();
      const status = String(query?.status || "");
      const sourceType = String(query?.sourceType || "");
      let list = inspections.slice();
      if (keyword) {
        list = list.filter(
          (r: any) =>
            r.inspNo.toLowerCase().includes(keyword) ||
            r.sourceNo.toLowerCase().includes(keyword) ||
            r.materialName.toLowerCase().includes(keyword) ||
            r.batchNo.toLowerCase().includes(keyword)
        );
      }
      if (status) list = list.filter((r: any) => r.status === status);
      if (sourceType)
        list = list.filter((r: any) => r.sourceType === sourceType);
      return {
        code: 0,
        message: "操作成功",
        data: {
          list: list.slice(
            (currentPage - 1) * pageSize,
            currentPage * pageSize
          ),
          total: list.length,
          pageSize,
          currentPage
        }
      };
    }
  },
  {
    url: "/qms/inspection/detail",
    method: "get",
    response: ({ query }) => {
      const row = inspections.find(r => r.id === Number(query?.id));
      if (!row) return { code: 4004, message: "检验单不存在", data: null };
      return { code: 0, message: "操作成功", data: row };
    }
  },
  {
    url: "/qms/inspection/save",
    method: "post",
    response: ({ body }) => {
      if (body?.id) {
        const row = inspections.find(r => r.id === Number(body.id));
        if (!row) return { code: 4004, message: "检验单不存在", data: null };
        if (row.status === "passed" || row.status === "failed") {
          return {
            code: 4001,
            message: "已判定的检验单不允许修改",
            data: null
          };
        }
        Object.assign(row, body, { id: row.id });
        return { code: 0, message: "修改成功", data: null };
      }
      const id = inspections.reduce((m, r) => Math.max(m, r.id), 0) + 1;
      inspections.unshift({
        ...body,
        id,
        inspNo: `QC2026${pad(int(1, 12))}${pad(int(1, 28))}${pad(id)}`,
        status: "draft",
        inspector: "",
        inspTime: "",
        okQty: Number(body?.qty || 0),
        ngQty: 0
      } as any);
      return { code: 0, message: "新增成功", data: null };
    }
  },
  {
    url: "/qms/inspection/submit",
    method: "post",
    response: ({ body }) => {
      const row = inspections.find(r => r.id === Number(body?.id));
      if (!row) return { code: 4004, message: "检验单不存在", data: null };
      if (row.status !== "draft") {
        return { code: 4001, message: "只有草稿状态允许提交", data: null };
      }
      if (!row.batchNo) {
        return { code: 4002, message: "缺少批次号，不允许提交", data: null };
      }
      row.status = "waiting";
      return { code: 0, message: "已提交待检验", data: null };
    }
  },
  {
    url: "/qms/inspection/judge",
    method: "post",
    response: ({ body }) => {
      const row = inspections.find(r => r.id === Number(body?.id));
      if (!row) return { code: 4004, message: "检验单不存在", data: null };
      if (row.status !== "waiting") {
        return { code: 4001, message: "只有待检验状态允许判定", data: null };
      }
      const ngQty = Number(body?.ngQty || 0);
      if (ngQty < 0 || ngQty > row.qty) {
        return { code: 4003, message: "不良数量不合法", data: null };
      }
      if (ngQty > 0 && !body?.defectCode) {
        return { code: 4003, message: "有不良品必须选择不良代码", data: null };
      }
      row.ngQty = ngQty;
      row.okQty = row.qty - ngQty;
      row.defectCode = ngQty > 0 ? String(body?.defectCode || "") : "";
      row.inspector = String(body?.inspector || "李质检");
      row.inspTime = new Date().toISOString().slice(0, 16).replace("T", " ");
      row.status = ngQty > 0 ? "failed" : "passed";
      row.remark = String(body?.remark || row.remark || "");
      return {
        code: 0,
        message: ngQty > 0 ? "已判定为不合格" : "已判定为合格",
        data: null
      };
    }
  },
  {
    url: "/qms/inspection/delete",
    method: "post",
    response: ({ body }) => {
      const idx = inspections.findIndex(r => r.id === Number(body?.id));
      if (idx > -1) {
        if (inspections[idx]!.status !== "draft") {
          return { code: 4001, message: "只有草稿状态允许删除", data: null };
        }
        inspections.splice(idx, 1);
      }
      return { code: 0, message: "删除成功", data: null };
    }
  }
]);
