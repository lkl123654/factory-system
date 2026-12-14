import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { reportRows, workOrderRows } from "../mock-shared/mes-store";

/**
 * 生产月报（OEE 汇总 + 导出）
 *
 * 数据全部来自共享的「报工账」与「工单账」，不另造假数据：
 * 报工登记一条，这张报表的数字立刻跟着变。
 *
 * OEE 口径（和很多厂里不统一的算法不同，这里把口径固定下来，前后端必须一致）：
 *   时间稼动率 = 运行工时 / (运行工时 + 停机分钟 / 60)
 *   性能稼动率 = 标准工时 / 运行工时
 *   质量指数   = 合格数 / (合格数 + 不良数)
 *   OEE        = 时间稼动率 × 性能稼动率 × 质量指数
 *
 * 标准工时优先按「工单工艺路线里该工序的 hours ÷ 工单数量 × 本次报工数量」算；
 * 工单对不上时退回默认单件工时（0.035 h/件），所以性能稼动率是估算值，
 * 真实后端请按工艺路线的标准工时算。
 */

const DEFAULT_UNIT_HOURS = 0.035;

function pad(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

function nowText() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function ratio(part: number, total: number) {
  return total > 0 ? round2((part / total) * 100) : 0;
}

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function dateOf(time: string) {
  return String(time || "").slice(0, 10);
}

/** 单条报工对应的标准工时（小时） */
function stdHoursOf(report: any): number {
  const total = Number(report.okQty || 0) + Number(report.ngQty || 0);
  if (total <= 0) return 0;
  const workOrder = workOrderRows().find(
    (row: any) => row.orderNo === report.workOrderNo
  );
  const qty = Number(workOrder?.qty || 0);
  if (workOrder && qty > 0) {
    const routes = (workOrder.routes || []) as any[];
    const route =
      routes.find((item: any) => item.name === report.processName) || routes[0];
    const hours = Number(route?.hours || 0);
    if (hours > 0) return (hours / qty) * total;
  }
  return DEFAULT_UNIT_HOURS * total;
}

interface Bucket {
  reports: number;
  okQty: number;
  ngQty: number;
  runHours: number;
  stopMinutes: number;
  stdHours: number;
}

function emptyBucket(): Bucket {
  return {
    reports: 0,
    okQty: 0,
    ngQty: 0,
    runHours: 0,
    stopMinutes: 0,
    stdHours: 0
  };
}

function feed(bucket: Bucket, report: any, stdHours: number) {
  bucket.reports += 1;
  bucket.okQty += Number(report.okQty || 0);
  bucket.ngQty += Number(report.ngQty || 0);
  bucket.runHours += Number(report.runHours || 0);
  bucket.stopMinutes += Number(report.stopMinutes || 0);
  bucket.stdHours += stdHours;
}

function metricsOf(bucket: Bucket) {
  const total = bucket.okQty + bucket.ngQty;
  const runHours = round2(bucket.runHours);
  const stopMinutes = Math.round(bucket.stopMinutes);
  const availability = clamp01(
    runHours > 0 || stopMinutes > 0
      ? runHours / (runHours + stopMinutes / 60)
      : 0
  );
  const performance = clamp01(runHours > 0 ? bucket.stdHours / runHours : 0);
  const quality = clamp01(total > 0 ? bucket.okQty / total : 0);
  return {
    reports: bucket.reports,
    okQty: bucket.okQty,
    ngQty: bucket.ngQty,
    rate: ratio(bucket.okQty, total),
    runHours,
    stopMinutes,
    stdHours: round2(bucket.stdHours),
    availability: round2(availability * 100),
    performance: round2(performance * 100),
    quality: round2(quality * 100),
    oee: round2(availability * performance * quality * 100)
  };
}

function topOf(map: Map<string, number>, limit = 6) {
  return Array.from(map.entries())
    .map(([name, value]) => ({ name, value: round2(value) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

export default defineFakeRoute([
  {
    url: "/mes/reports/production",
    method: "get",
    response: ({ query }) => {
      const month = String(query.month || "") || String(nowText().slice(0, 7));
      const machine = String(query.machine || "");
      const all = reportRows();

      const months = Array.from(
        new Set(
          all
            .map((row: any) => String(row.reportTime || "").slice(0, 7))
            .filter(Boolean)
        )
      )
        .sort()
        .reverse();

      const machineOptions = Array.from(
        new Set(
          all.map((row: any) => String(row.machine || "")).filter(Boolean)
        )
      ).sort();

      const list = all.filter((row: any) => {
        const time = String(row.reportTime || "");
        if (!time.startsWith(month)) return false;
        if (machine && row.machine !== machine) return false;
        return true;
      });

      const total = emptyBucket();
      const byDate = new Map<string, Bucket>();
      const byMachine = new Map<string, Bucket>();
      const byProcess = new Map<string, Bucket>();
      const defectMap = new Map<string, number>();
      const stopMap = new Map<string, number>();

      list.forEach((row: any) => {
        const stdHours = stdHoursOf(row);
        feed(total, row, stdHours);

        const date = dateOf(row.reportTime);
        const dateBucket = byDate.get(date) || emptyBucket();
        feed(dateBucket, row, stdHours);
        byDate.set(date, dateBucket);

        const machineKey = String(row.machine || "未指定");
        const machineBucket = byMachine.get(machineKey) || emptyBucket();
        feed(machineBucket, row, stdHours);
        byMachine.set(machineKey, machineBucket);

        const processKey = String(row.processName || "未指定");
        const processBucket = byProcess.get(processKey) || emptyBucket();
        feed(processBucket, row, stdHours);
        byProcess.set(processKey, processBucket);

        if (Number(row.ngQty || 0) > 0 && row.ngCode) {
          defectMap.set(
            row.ngCode,
            (defectMap.get(row.ngCode) || 0) + Number(row.ngQty || 0)
          );
        }
        if (Number(row.stopMinutes || 0) > 0 && row.stopReason) {
          stopMap.set(
            row.stopReason,
            (stopMap.get(row.stopReason) || 0) + Number(row.stopMinutes || 0)
          );
        }
      });

      const trend = Array.from(byDate.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, bucket]) => {
          const metrics = metricsOf(bucket);
          return {
            date,
            label: date.slice(8, 10),
            okQty: metrics.okQty,
            ngQty: metrics.ngQty,
            rate: metrics.rate,
            runHours: metrics.runHours,
            stopMinutes: metrics.stopMinutes,
            oee: metrics.oee
          };
        });

      const machines = Array.from(byMachine.entries())
        .map(([name, bucket]) => ({ machine: name, ...metricsOf(bucket) }))
        .sort((a, b) => b.oee - a.oee);

      const processes = Array.from(byProcess.entries())
        .map(([name, bucket]) => ({ processName: name, ...metricsOf(bucket) }))
        .sort((a, b) => b.okQty - a.okQty);

      return {
        code: 0,
        message: "操作成功",
        data: {
          month,
          machine,
          generatedAt: nowText(),
          months,
          machineOptions,
          kpi: metricsOf(total),
          trend,
          machines,
          processes,
          defects: topOf(defectMap),
          stops: topOf(stopMap)
        }
      };
    }
  }
]);
