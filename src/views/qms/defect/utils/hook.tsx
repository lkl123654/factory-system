import { onMounted, reactive, ref } from "vue";
import type { Ref } from "vue";
import type { PaginationProps } from "@pureadmin/table";
import { message } from "@/utils/message";
import { ElMessageBox } from "element-plus";
import {
  closeDefect,
  deleteDefect,
  getDefectList,
  getDefectStats
} from "./api";
import type { DefectProcess, DefectStatus, DefectStats } from "./types";

export const statusMap: Record<
  DefectStatus,
  { label: string; type: "primary" | "success" | "warning" | "info" | "danger" }
> = {
  open: { label: "待处理", type: "danger" },
  processing: { label: "处理中", type: "warning" },
  closed: { label: "已关闭", type: "success" }
};

export const processMap: Record<
  string,
  { label: string; type: "primary" | "success" | "warning" | "info" | "danger" }
> = {
  rework: { label: "返工", type: "primary" },
  concession: { label: "让步接收", type: "warning" },
  return: { label: "退回供应商", type: "info" },
  scrap: { label: "报废", type: "danger" }
};

export const defectCodeOptions = [
  "尺寸超差",
  "表面划伤",
  "毛刺未清",
  "装夹变形",
  "刀具磨损",
  "程序错误",
  "材料缺陷"
];

export const warehouseOptions = [
  "原材料库 A",
  "半成品库 B",
  "成品库 C",
  "刀具库 D"
];

export function useDefect(_tableRef?: Ref) {
  const form = reactive({
    keyword: "",
    status: "",
    process: ""
  });
  const loading = ref(false);
  const dataList = ref<any[]>([]);
  const stats = ref<DefectStats>({
    total: 0,
    open: 0,
    processing: 0,
    closed: 0,
    scrapQty: 0,
    pendingQty: 0
  });
  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    { label: "不良单号", prop: "defectNo", minWidth: 165, fixed: "left" },
    {
      label: "来源",
      prop: "sourceNo",
      minWidth: 150,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.sourceNo || "-"}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.sourceType === "inspection" ? "检验单" : "报工记录"}
          </div>
        </div>
      )
    },
    {
      label: "物料 / 批次",
      prop: "materialCode",
      minWidth: 170,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.materialName}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.batchNo}
          </div>
        </div>
      )
    },
    {
      label: "不良",
      prop: "qty",
      width: 110,
      align: "center",
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div class="text-(--el-color-danger)">
            {row.qty} {row.unit}
          </div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.defectCode}
          </div>
        </div>
      )
    },
    {
      label: "处理方式",
      prop: "process",
      width: 110,
      cellRenderer: ({ row, props }) =>
        row.process ? (
          <el-tag
            size={props.size}
            type={processMap[row.process]?.type}
            effect="plain"
          >
            {processMap[row.process]?.label}
          </el-tag>
        ) : (
          <span class="text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            未处理
          </span>
        )
    },
    {
      label: "状态",
      prop: "status",
      width: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          type={statusMap[row.status as DefectStatus]?.type}
          effect="plain"
        >
          {statusMap[row.status as DefectStatus]?.label || row.status}
        </el-tag>
      )
    },
    {
      label: "责任人 / 时间",
      prop: "owner",
      minWidth: 140,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.owner || "-"}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.closedAt || row.createdAt}
          </div>
        </div>
      )
    },
    { label: "操作", fixed: "right", width: 250, slot: "operation" }
  ];

  async function onFetch() {
    loading.value = true;
    try {
      const { data } = await getDefectList({
        keyword: form.keyword,
        status: form.status,
        process: form.process,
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
    const { data } = await getDefectStats();
    stats.value = data;
  }

  function refresh() {
    onFetch();
    fetchStats();
  }

  function onSearch() {
    pagination.currentPage = 1;
    onFetch();
  }

  function onReset() {
    form.keyword = "";
    form.status = "";
    form.process = "";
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

  async function handleClose(row: { id: number; defectNo: string }) {
    try {
      await ElMessageBox.confirm(
        `确认关闭不良单 ${row.defectNo} 吗？关闭后不能再改处理方式。`,
        "关闭确认",
        { type: "warning", draggable: true }
      );
    } catch {
      return;
    }
    const { code, message: msg } = await closeDefect({ id: row.id });
    message(msg || (code === 0 ? "已关闭" : "关闭失败"), {
      type: code === 0 ? "success" : "error"
    });
    if (code === 0) refresh();
  }

  async function handleDelete(row: { id: number; defectNo: string }) {
    try {
      await ElMessageBox.confirm(
        `确认删除不良单 ${row.defectNo} 吗？`,
        "删除确认",
        { type: "warning", draggable: true }
      );
    } catch {
      return;
    }
    const { code } = await deleteDefect(row.id);
    message(code === 0 ? "删除成功" : "删除失败", {
      type: code === 0 ? "success" : "error"
    });
    if (code === 0) {
      if (dataList.value.length === 1 && pagination.currentPage > 1) {
        pagination.currentPage -= 1;
      }
      refresh();
    }
  }

  function processLabel(process: DefectProcess) {
    return process ? processMap[process]?.label || process : "未处理";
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
    onFetch,
    refresh,
    fetchStats,
    onSearch,
    onReset,
    handleSizeChange,
    handleCurrentChange,
    handleClose,
    handleDelete,
    processLabel
  };
}
