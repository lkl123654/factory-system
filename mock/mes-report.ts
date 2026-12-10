import { defineFakeRoute } from "vite-plugin-fake-server/client";
import {
  applyReportDelta,
  findWorkOrder,
  registerReports
} from "../mock-shared/mes-store";

/**
 * 车间报工演示数据。核心约束（与 schema 设计一致）：
 * 1) 一次报工 = 一个工单 + 一道工序 + 一台机台 + 一个班次，同组合不允许重复报工；
 * 2) 有不良必须有不良代码（良率归因），有停机必须有停机原因（OEE 损失归因）；
 * 3) 报工是工单完工数量的唯一回写来源，也是设备稼动率、良率的数据源。
 */
function createRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const rand = createRandom(20261210);
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)]!;
const int = (min: number, max: number) =>
  Math.floor(rand() * (max - min + 1)) + min;

const products = [
  { customer: "无锡威孚高科", name: "TC4 钛合金接头" },
  { customer: "常州光洋轴承", name: "7075 铝盒体上盖" },
  { customer: "宁德时代结构件", name: "6061 铝板安装支架" },
  { customer: "深圳汇川技术", name: "6061 铝板安装支架" },
  { customer: "苏州恒力精密", name: "45# 钢传动轴" },
  { customer: "上海瑞玛工业", name: "7075 铝盒体上盖" },
  { customer: "宁波华翔机械", name: "45# 钢传动轴" },
  { customer: "昆山精密五金", name: "20CrMnTi 齿轮坯" }
];

const processes = [
  "CNC 车削",
  "CNC 铣削",
  "加工中心",
  "磨削",
  "去毛刺",
  "检验"
];

const machines = ["CNC-01", "CNC-02", "CNC-03", "TURN-01", "TURN-02", "MC-05"];

const operators = ["张伟", "李强", "王敏", "陈斌", "赵磊", "刘洋", "孙鹏"];

const shifts = ["day", "day", "middle", "night"] as const;

const ngCodes = [
  "尺寸超差",
  "表面划伤",
  "毛刺未清",
  "装夹变形",
  "刀具磨损",
  "程序错误",
  "材料缺陷"
];

const stopReasons = [
  "换刀",
  "调机",
  "待料",
  "待检",
  "设备故障",
  "程序调试",
  "缺人"
];

const remarks = [
  "",
  "",
  "",
  "首件已送检",
  "刀具寿命临界，已提醒换刀",
  "工装重新校正后恢复",
  "毛坯料硬度偏高，进给降一档"
];

function pad(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

function buildReport(index: number) {
  const p = products[index % products.length]!;
  const processName = processes[index % processes.length]!;
  const machine =
    processName === "去毛刺" || processName === "检验"
      ? "手工"
      : machines[index % machines.length]!;
  const okQty = int(8, 120);
  const ngQty = rand() < 0.35 ? int(1, 6) : 0;
  const stopMinutes = rand() < 0.45 ? int(5, 75) : 0;
  const runHours =
    Number((okQty / int(12, 40) + rand() * 0.6).toFixed(1)) || 0.5;
  const total = okQty + ngQty;
  const rate = Number(((okQty / total) * 100).toFixed(1));

  return {
    id: index + 1,
    reportNo: `RP2026${pad(int(1, 12))}${pad(index + 1)}`,
    workOrderNo: `WO2026${pad(int(1, 12))}${pad(int(1, 36))}`,
    customer: p.customer,
    productName: p.name,
    processName,
    machine,
    operator: pick(operators),
    shift: shifts[index % shifts.length]!,
    reportTime: `2026-12-${pad(int(1, 10))} ${pad(int(7, 22))}:${pad(pick([0, 10, 15, 30, 45, 55]))}`,
    okQty,
    ngQty,
    ngCode: ngQty > 0 ? pick(ngCodes) : "",
    runHours,
    stopMinutes,
    stopReason: stopMinutes > 0 ? pick(stopReasons) : "",
    rate,
    remark: pick(remarks)
  };
}

export const reports = registerReports(
  Array.from({ length: 68 }, (_, i) => buildReport(i))
);

export default defineFakeRoute([
  {
    url: "/mes/report/list",
    method: "get",
    response: ({ query }) => {
      const {
        keyword = "",
        shift = "",
        machine = "",
        currentPage = 1,
        pageSize = 10
      } = query;
      let list = reports;
      if (keyword) {
        const k = String(keyword).toLowerCase();
        list = list.filter(
          r =>
            r.reportNo.toLowerCase().includes(k) ||
            r.workOrderNo.toLowerCase().includes(k) ||
            r.customer.toLowerCase().includes(k) ||
            r.productName.toLowerCase().includes(k) ||
            r.machine.toLowerCase().includes(k) ||
            r.operator.toLowerCase().includes(k)
        );
      }
      if (shift) list = list.filter(r => r.shift === shift);
      if (machine) list = list.filter(r => r.machine === machine);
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
    url: "/mes/report/stats",
    method: "get",
    response: () => {
      const okQty = reports.reduce((s, r) => s + r.okQty, 0);
      const ngQty = reports.reduce((s, r) => s + r.ngQty, 0);
      const stopMinutes = reports.reduce((s, r) => s + r.stopMinutes, 0);
      const runHours = Number(
        reports.reduce((s, r) => s + r.runHours, 0).toFixed(1)
      );
      const rate = okQty + ngQty > 0 ? okQty / (okQty + ngQty) : 0;
      return {
        code: 0,
        message: "操作成功",
        data: {
          total: reports.length,
          okQty,
          ngQty,
          rate: Number((rate * 100).toFixed(1)),
          stopMinutes,
          runHours
        }
      };
    }
  },
  {
    url: "/mes/report/save",
    method: "post",
    response: ({ body }) => {
      const okQty = Number(body?.okQty || 0);
      const ngQty = Number(body?.ngQty || 0);
      const stopMinutes = Number(body?.stopMinutes || 0);
      if (!body?.workOrderNo) {
        return { code: 4001, message: "请先选择工单", data: null };
      }
      if (!findWorkOrder(body.workOrderNo)) {
        return {
          code: 4006,
          message: `工单 ${body.workOrderNo} 不存在，请重新选择`,
          data: null
        };
      }
      if (okQty + ngQty <= 0) {
        return {
          code: 4002,
          message: "合格数与不良数不能都为 0",
          data: null
        };
      }
      if (ngQty > 0 && !body?.ngCode) {
        return {
          code: 4003,
          message: "有不良品必须选择不良代码，否则良率无法归因",
          data: null
        };
      }
      if (stopMinutes > 0 && !body?.stopReason) {
        return {
          code: 4004,
          message: "有停机时间必须选择停机原因，否则 OEE 无法归因",
          data: null
        };
      }
      const dup = reports.some(
        r =>
          r.id !== Number(body?.id) &&
          r.workOrderNo === body.workOrderNo &&
          r.processName === body.processName &&
          r.machine === body.machine &&
          r.shift === body.shift
      );
      if (dup) {
        return {
          code: 4005,
          message: "该工单这道工序在这个班次已报过工，请勿重复报工",
          data: null
        };
      }
      const total = okQty + ngQty;
      const rate = Number(((okQty / total) * 100).toFixed(1));

      if (body?.id) {
        const row = reports.find(r => r.id === Number(body.id));
        if (!row) return { code: 4004, message: "报工记录不存在", data: null };
        const beforeOk = Number(row.okQty || 0);
        const beforeNg = Number(row.ngQty || 0);
        Object.assign(row, body, {
          id: row.id,
          reportNo: row.reportNo,
          okQty,
          ngQty,
          stopMinutes,
          rate,
          ngCode: ngQty > 0 ? body.ngCode : "",
          stopReason: stopMinutes > 0 ? body.stopReason : ""
        });
        // 改报工要把差额补给工单
        applyReportDelta(
          row.workOrderNo,
          okQty - beforeOk,
          ngQty - beforeNg,
          row.reportTime
        );
        return { code: 0, message: "修改成功", data: null };
      }

      const id = reports.reduce((m, r) => Math.max(m, r.id), 0) + 1;
      const created = {
        ...body,
        id,
        reportNo: `RP2026${pad(int(1, 12))}${pad(id)}`,
        okQty,
        ngQty,
        stopMinutes,
        rate,
        ngCode: ngQty > 0 ? body.ngCode : "",
        stopReason: stopMinutes > 0 ? body.stopReason : "",
        reportTime:
          body.reportTime ||
          new Date().toISOString().slice(0, 16).replace("T", " ")
      } as any;
      reports.unshift(created);
      // 报工是工单完工数量的唯一回写来源
      applyReportDelta(created.workOrderNo, okQty, ngQty, created.reportTime);
      return { code: 0, message: "报工成功", data: null };
    }
  },
  {
    url: "/mes/report/delete",
    method: "post",
    response: ({ body }) => {
      const idx = reports.findIndex(r => r.id === Number(body?.id));
      if (idx > -1) {
        const row = reports[idx];
        // 删报工要把完工数量退回去
        applyReportDelta(
          row.workOrderNo,
          -Number(row.okQty || 0),
          -Number(row.ngQty || 0),
          row.reportTime
        );
        reports.splice(idx, 1);
      }
      return { code: 0, message: "删除成功", data: null };
    }
  }
]);
