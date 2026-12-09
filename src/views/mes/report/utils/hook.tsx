import { ref, reactive, onMounted } from "vue";
import type { Ref } from "vue";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import type { PaginationProps } from "@pureadmin/table";
import { getReportList, getReportStats, deleteReport } from "./api";
import type { ReportRow, ReportStats, ShiftKey } from "./types";

export const shiftMap: Record<ShiftKey, { label: string; type: string }> = {
  day: { label: "白班", type: "primary" },
  middle: { label: "中班", type: "warning" },
  night: { label: "夜班", type: "info" }
};

/** 良率着色：>=98 绿、>=95 黄、其余红 */
export function rateColor(rate: number) {
  if (rate >= 98) return "var(--el-color-success)";
  if (rate >= 95) return "var(--el-color-warning)";
  return "var(--el-color-danger)";
}

export function useReport(_tableRef?: Ref) {
  const form = reactive({
    keyword: "",
    shift: "" as ShiftKey | "",
    machine: ""
  });

  const loading = ref(false);
  const dataList = ref<ReportRow[]>([]);

  const stats = ref<ReportStats>({
    total: 0,
    okQty: 0,
    ngQty: 0,
    rate: 0,
    stopMinutes: 0,
    runHours: 0
  });

  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    {
      label: "报工单号",
      prop: "reportNo",
      minWidth: 150,
      fixed: "left"
    },
    {
      label: "工单号",
      prop: "workOrderNo",
      minWidth: 150
    },
    {
      label: "产品 / 客户",
      prop: "productName",
      minWidth: 160,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.productName}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.customer}
          </div>
        </div>
      )
    },
    {
      label: "工序",
      prop: "processName",
      width: 100
    },
    {
      label: "机台",
      prop: "machine",
      width: 100
    },
    {
      label: "报工人 / 班次",
      prop: "operator",
      width: 110,
      cellRenderer: ({ row, props }) => (
        <div class="leading-5">
          <div>{row.operator}</div>
          <div class="text-xs">
            <el-tag
              size={props.size}
              type={(shiftMap[row.shift as ShiftKey]?.type ?? "info") as any}
              effect="plain"
            >
              {shiftMap[row.shift as ShiftKey]?.label ?? row.shift}
            </el-tag>
          </div>
        </div>
      )
    },
    {
      label: "合格 / 不良",
      prop: "okQty",
      width: 100,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.okQty}</div>
          <div
            class={
              row.ngQty > 0
                ? "text-xs text-(--el-color-danger)"
                : "text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]"
            }
          >
            不良 {row.ngQty}
            {row.ngCode ? ` · ${row.ngCode}` : ""}
          </div>
        </div>
      )
    },
    {
      label: "良率",
      prop: "rate",
      width: 90,
      cellRenderer: ({ row }) => (
        <span style={{ color: rateColor(row.rate), fontWeight: 600 }}>
          {row.rate}%
        </span>
      )
    },
    {
      label: "工时 / 停机",
      prop: "runHours",
      width: 160,
      cellRenderer: ({ row }) => (
        <div class="leading-5 whitespace-nowrap">
          <div>{row.runHours} h</div>
          <div
            class={
              row.stopMinutes > 0
                ? "text-xs text-(--el-color-warning)"
                : "text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]"
            }
          >
            {row.stopMinutes > 0
              ? `停机 ${row.stopMinutes} 分 · ${row.stopReason}`
              : "无停机"}
          </div>
        </div>
      )
    },
    {
      label: "报工时间",
      prop: "reportTime",
      minWidth: 140
    },
    {
      label: "操作",
      fixed: "right",
      width: 150,
      slot: "operation"
    }
  ];

  async function onFetch() {
    loading.value = true;
    try {
      const { data } = await getReportList({
        keyword: form.keyword,
        shift: form.shift,
        machine: form.machine,
        currentPage: pagination.currentPage,
        pageSize: pagination.pageSize
      });
      dataList.value = data.list ?? [];
      pagination.total = data.total ?? 0;
    } finally {
      loading.value = false;
    }
  }

  async function fetchStats() {
    const { data } = await getReportStats();
    if (data) stats.value = data;
  }

  function onSearch() {
    pagination.currentPage = 1;
    onFetch();
  }

  function onReset() {
    form.keyword = "";
    form.shift = "";
    form.machine = "";
    onSearch();
  }

  function handleSizeChange(val: number) {
    pagination.pageSize = val;
    onFetch();
  }

  function handleCurrentChange(val: number) {
    pagination.currentPage = val;
    onFetch();
  }

  async function handleDelete(row: ReportRow) {
    await ElMessageBox.confirm(
      `确认删除报工记录 ${row.reportNo} 吗？删除后该工单的完工数量会同步减少。`,
      "删除确认",
      {
        type: "warning",
        confirmButtonText: "确认删除",
        cancelButtonText: "取消"
      }
    );
    const { code, message: msg } = await deleteReport(row.id);
    message(msg, { type: code === 0 ? "success" : "error" });
    if (
      code === 0 &&
      dataList.value.length === 1 &&
      pagination.currentPage > 1
    ) {
      pagination.currentPage -= 1;
    }
    refresh();
  }

  function refresh() {
    onFetch();
    fetchStats();
  }

  onMounted(() => {
    refresh();
  });

  return {
    form,
    loading,
    columns,
    dataList,
    stats,
    pagination,
    onSearch,
    onReset,
    onFetch,
    refresh,
    handleSizeChange,
    handleCurrentChange,
    handleDelete
  };
}
