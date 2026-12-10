import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { queryMoves, stockMoves, stockRows } from "../mock-shared/erp-store";
import { defectRows, inspectionRows } from "../mock-shared/qms-store";

/**
 * 质量追溯：给一个批次号 / 物料编码 / 单据号 / 检验单号，反查这条链上发生过什么。
 *
 * 数据全部来自共享账本（库存行、出入库流水、检验单、不良单），所以报工、入库、
 * 出库、判定之后这里立刻能看到，不需要额外同步。
 */
function matchKeyword(keyword: string) {
  const key = keyword.trim().toLowerCase();
  if (!key) return null;
  // 1) 批次号最精确
  const batch = stockRows.find(row => row.batchNo.toLowerCase() === key);
  if (batch) return { by: "批次号", batchNo: batch.batchNo };
  // 2) 物料编码
  const material = stockRows.find(
    row => row.materialCode.toLowerCase() === key
  );
  if (material) return { by: "物料编码", materialCode: material.materialCode };
  // 3) 单据号（入库 IN / 出库 OT / 盘点 PD / 不良 DP）
  const move = stockMoves.find(item => item.docNo.toLowerCase() === key);
  if (move) return { by: "单据号", batchNo: move.batchNo };
  const defect = defectRows().find(
    item =>
      String(item.defectNo).toLowerCase() === key ||
      String(item.sourceNo).toLowerCase() === key
  );
  if (defect) return { by: "不良单号", batchNo: defect.batchNo };
  const inspection = inspectionRows().find(
    item =>
      String(item.inspNo || item.inspectionNo || "").toLowerCase() === key ||
      String(item.sourceNo).toLowerCase() === key
  );
  if (inspection) return { by: "检验单号", batchNo: inspection.batchNo };
  // 4) 模糊兜底
  const fuzzy = stockRows.find(
    row =>
      row.batchNo.toLowerCase().includes(key) ||
      row.materialCode.toLowerCase().includes(key) ||
      row.materialName.toLowerCase().includes(key)
  );
  if (fuzzy) return { by: "模糊匹配", batchNo: fuzzy.batchNo };
  return null;
}

export default defineFakeRoute([
  {
    url: "/qms/trace/query",
    method: "get",
    response: ({ query }) => {
      const keyword = String(query?.keyword || "").trim();
      if (!keyword)
        return { code: 4001, message: "请输入批次号、物料编码或单据号" };
      const matched = matchKeyword(keyword);
      if (!matched) {
        return {
          code: 4004,
          message: `没有找到「${keyword}」相关的批次、物料或单据`
        };
      }

      const rows = matched.batchNo
        ? stockRows.filter(row => row.batchNo === matched.batchNo)
        : stockRows.filter(
            row => row.materialCode === (matched as any).materialCode
          );
      const batches = rows.map(row => {
        const moves = queryMoves({
          materialCode: row.materialCode,
          batchNo: row.batchNo
        });
        const inQty = moves
          .filter(item => item.direction === "in")
          .reduce((sum, item) => sum + Number(item.qty || 0), 0);
        const outQty = moves
          .filter(item => item.direction === "out")
          .reduce((sum, item) => sum + Number(item.qty || 0), 0);
        return {
          batchNo: row.batchNo,
          materialCode: row.materialCode,
          materialName: row.materialName,
          spec: row.spec,
          unit: row.unit,
          warehouse: row.warehouse,
          location: row.location,
          qty: row.qty,
          safetyQty: row.safetyQty,
          updatedAt: row.updatedAt,
          inQty,
          outQty,
          movesCount: moves.length
        };
      });

      // 账本里没有这个批次（比如只做过检验、还没入库）时，用检验单信息补一行，
      // 否则追溯会显示「查不到」，但其实质量记录是有的。
      if (!batches.length) {
        const seed =
          inspectionRows().find(item => item.batchNo === matched.batchNo) ||
          defectRows().find(item => item.batchNo === matched.batchNo);
        if (seed) {
          batches.push({
            batchNo: seed.batchNo,
            materialCode: seed.materialCode || "",
            materialName: seed.materialName,
            spec: seed.spec,
            unit: seed.unit || "件",
            warehouse: seed.warehouse || "-",
            location: "-",
            qty: 0,
            safetyQty: 0,
            updatedAt: seed.inspTime || seed.createdAt || "",
            inQty: 0,
            outQty: 0,
            movesCount: 0
          } as any);
        }
      }

      const batchNos = new Set(batches.map(item => item.batchNo));
      const moves = stockMoves
        .filter(item => batchNos.has(item.batchNo))
        .slice()
        .sort((a, b) => (a.time < b.time ? 1 : -1));

      const inspections = inspectionRows()
        .filter(item => batchNos.has(item.batchNo) || item.sourceNo === keyword)
        .slice()
        .sort((a, b) => (a.inspTime < b.inspTime ? 1 : -1));

      const defects = defectRows()
        .filter(item => batchNos.has(item.batchNo))
        .slice()
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

      const timeline: Array<Record<string, any>> = [];
      moves.forEach(item => {
        timeline.push({
          time: item.time,
          type: item.direction === "in" ? "入库" : "出库",
          title: `${item.docNo}｜${item.docType}`,
          detail: `${item.materialName} 批次 ${item.batchNo} ${
            item.direction === "in" ? "+" : "-"
          }${item.qty}${""}`,
          qty: item.direction === "in" ? item.qty : -item.qty,
          balance: item.balance,
          operator: item.operator
        });
      });
      inspections.forEach(item => {
        timeline.push({
          time: item.inspTime || item.createdAt || "",
          type: "检验",
          title: `${item.inspNo || item.inspectionNo}｜${
            item.status === "passed"
              ? "判定合格"
              : item.status === "failed"
                ? "判定不合格"
                : "待检验"
          }`,
          detail: `抽检 ${item.qty}，合格 ${item.okQty ?? "-"}，不良 ${item.ngQty ?? 0}${
            item.defectCode ? `（${item.defectCode}）` : ""
          }`,
          qty: 0,
          balance: null,
          operator: item.inspector || ""
        });
      });
      defects.forEach(item => {
        timeline.push({
          time: item.createdAt,
          type: "不良",
          title: `${item.defectNo}｜${item.defectCode}`,
          detail: `不良 ${item.qty}，处理方式 ${
            {
              rework: "返工",
              concession: "让步接收",
              return: "退回供应商",
              scrap: "报废"
            }[item.process as string] || "待处理"
          }`,
          qty: -Number(item.qty || 0),
          balance: null,
          operator: item.owner || ""
        });
      });
      timeline.sort((a, b) => (String(a.time) < String(b.time) ? 1 : -1));

      const material = batches[0]
        ? {
            materialCode: batches[0].materialCode,
            materialName: batches[0].materialName,
            spec: batches[0].spec,
            unit: batches[0].unit
          }
        : null;

      return {
        code: 0,
        message: "操作成功",
        data: {
          keyword,
          matchedBy: matched.by,
          material,
          batches,
          moves,
          inspections,
          defects,
          timeline,
          summary: {
            batchCount: batches.length,
            totalQty: batches.reduce((sum, item) => sum + Number(item.qty), 0),
            inQty: batches.reduce((sum, item) => sum + Number(item.inQty), 0),
            outQty: batches.reduce((sum, item) => sum + Number(item.outQty), 0),
            inspectionCount: inspections.length,
            defectCount: defects.length,
            defectQty: defects.reduce(
              (sum, item) => sum + Number(item.qty || 0),
              0
            )
          }
        }
      };
    }
  }
]);
