import * as XLSX from "xlsx";
import type { ProductionReport } from "./types";

/**
 * 把月度生产报表导出成一个 Excel 工作簿（6 个 sheet）
 *
 * 走的是项目里已有的 xlsx 依赖，不额外装包；
 * 口径说明写进「汇总」sheet，别人拿去对账时不用再问。
 */
export function exportProductionReport(report: ProductionReport) {
  const { kpi, month, machine, generatedAt } = report;

  const summaryRows: unknown[][] = [
    ["月份", month],
    ["机台", machine || "全部机台"],
    ["生成时间", generatedAt],
    [],
    ["指标", "数值", "口径"],
    ["报工记录", kpi.reports, "条"],
    ["合格数", kpi.okQty, "件"],
    ["不良数", kpi.ngQty, "件"],
    ["良率(%)", kpi.rate, "合格 ÷（合格 + 不良）"],
    ["运行工时(h)", kpi.runHours, ""],
    ["停机(分钟)", kpi.stopMinutes, ""],
    ["标准工时(h)", kpi.stdHours, "按工单工艺路线标准工时折算"],
    [
      "时间稼动率(%)",
      kpi.availability,
      "运行工时 ÷（运行工时 + 停机分钟 ÷ 60）"
    ],
    ["性能稼动率(%)", kpi.performance, "标准工时 ÷ 运行工时"],
    ["质量指数(%)", kpi.quality, "合格 ÷（合格 + 不良）"],
    ["OEE(%)", kpi.oee, "时间稼动率 × 性能稼动率 × 质量指数"]
  ];

  const trendRows: unknown[][] = [
    ["日期", "合格", "不良", "良率(%)", "运行工时(h)", "停机(分钟)", "OEE(%)"],
    ...report.trend.map(row => [
      row.date,
      row.okQty,
      row.ngQty,
      row.rate,
      row.runHours,
      row.stopMinutes,
      row.oee
    ])
  ];

  const machineHeader = [
    "机台",
    "报工数",
    "合格",
    "不良",
    "良率(%)",
    "运行工时(h)",
    "停机(分钟)",
    "时间稼动率(%)",
    "性能稼动率(%)",
    "质量指数(%)",
    "OEE(%)"
  ];
  const machineRows: unknown[][] = [
    machineHeader,
    ...report.machines.map(row => [
      row.machine,
      row.reports,
      row.okQty,
      row.ngQty,
      row.rate,
      row.runHours,
      row.stopMinutes,
      row.availability,
      row.performance,
      row.quality,
      row.oee
    ])
  ];

  const processRows: unknown[][] = [
    ["工序", ...machineHeader.slice(1)],
    ...report.processes.map(row => [
      row.processName,
      row.reports,
      row.okQty,
      row.ngQty,
      row.rate,
      row.runHours,
      row.stopMinutes,
      row.availability,
      row.performance,
      row.quality,
      row.oee
    ])
  ];

  const defectRows: unknown[][] = [
    ["不良代码", "不良数量"],
    ...report.defects.map(row => [row.name, row.value])
  ];
  const stopRows: unknown[][] = [
    ["停机原因", "停机分钟"],
    ...report.stops.map(row => [row.name, row.value])
  ];

  const workbook = XLSX.utils.book_new();
  const sheets: Array<[string, unknown[][]]> = [
    ["汇总", summaryRows],
    ["日趋势", trendRows],
    ["按机台", machineRows],
    ["按工序", processRows],
    ["不良 TOP", defectRows],
    ["停机 TOP", stopRows]
  ];
  for (const [name, rows] of sheets) {
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    if (name !== "汇总") {
      sheet["!cols"] = (rows[0] as unknown[]).map((_, index) => ({
        wch: index === 0 ? 16 : 14
      }));
    }
    XLSX.utils.book_append_sheet(workbook, sheet, name);
  }

  const fileMonth = month || "未指定月份";
  const fileMachine = machine || "全部机台";
  XLSX.writeFile(workbook, `生产月报_${fileMonth}_${fileMachine}.xlsx`);
}
