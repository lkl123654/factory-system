import { computed, onMounted, reactive, ref } from "vue";
import type { Ref } from "vue";
import type { PaginationProps } from "@pureadmin/table";
import { message } from "@/utils/message";
import { ElMessageBox } from "element-plus";
import { getStockTakeList, deleteStockTake } from "./api";
import type { StockTakeStatus } from "./types";

export const statusMap: Record<
  StockTakeStatus,
  { label: string; type: "primary" | "success" | "warning" | "info" | "danger" }
> = {
  draft: { label: "草稿", type: "info" },
  pending: { label: "待审核", type: "warning" },
  adjusted: { label: "已调整", type: "success" },
  void: { label: "已作废", type: "danger" }
};

export const warehouseOptions = [
  "原材料库 A",
  "半成品库 B",
  "成品库 C",
  "刀具库 D"
];

export function diffText(row: { gainQty: number; lossQty: number }) {
  const gain = Number(row.gainQty || 0);
  const loss = Number(row.lossQty || 0);
  if (!gain && !loss) return "账实一致";
  return `盈 ${gain} / 亏 ${loss}`;
}

export function useStockTake(_tableRef?: Ref) {
  const form = reactive({
    keyword: "",
    status: "",
    warehouse: ""
  });
  const loading = ref(false);
  const dataList = ref<any[]>([]);
  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    {
      label: "盘点单号",
      prop: "docNo",
      minWidth: 160,
      fixed: "left"
    },
    { label: "仓库", prop: "warehouse", minWidth: 120 },
    { label: "盘点日期", prop: "takeDate", width: 120 },
    { label: "盘点人", prop: "operator", width: 100 },
    { label: "明细数", prop: "itemCount", width: 90, align: "center" },
    {
      label: "差异",
      prop: "gainQty",
      minWidth: 150,
      cellRenderer: ({ row }) => {
        const gain = Number(row.gainQty || 0);
        const loss = Number(row.lossQty || 0);
        if (!gain && !loss) {
          return (
            <span class="text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
              账实一致
            </span>
          );
        }
        return (
          <div class="leading-5">
            {gain ? (
              <div class="text-(--el-color-success)">盈 {gain}</div>
            ) : null}
            {loss ? (
              <div class="text-(--el-color-danger)">亏 {loss}</div>
            ) : null}
          </div>
        );
      }
    },
    {
      label: "状态",
      prop: "status",
      width: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          type={statusMap[row.status as StockTakeStatus]?.type}
          effect="plain"
        >
          {statusMap[row.status as StockTakeStatus]?.label || row.status}
        </el-tag>
      )
    },
    {
      label: "审核人 / 调账时间",
      prop: "auditor",
      minWidth: 140,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.auditor || "-"}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.adjustTime || "-"}
          </div>
        </div>
      )
    },
    {
      label: "操作",
      fixed: "right",
      width: 180,
      slot: "operation"
    }
  ];

  const hasData = computed(() => dataList.value.length > 0);

  async function onFetch() {
    loading.value = true;
    try {
      const { data } = await getStockTakeList({
        keyword: form.keyword,
        status: form.status,
        warehouse: form.warehouse,
        currentPage: pagination.currentPage,
        pageSize: pagination.pageSize
      });
      dataList.value = data.list ?? [];
      pagination.total = data.total ?? 0;
    } finally {
      loading.value = false;
    }
  }

  function onSearch() {
    pagination.currentPage = 1;
    onFetch();
  }

  function onReset() {
    form.keyword = "";
    form.status = "";
    form.warehouse = "";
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

  async function handleDelete(row: { id: number; docNo: string }) {
    try {
      await ElMessageBox.confirm(
        `确认删除盘点单 ${row.docNo} 吗？删除后这张单的实盘数据不会保留。`,
        "删除确认",
        { type: "warning", draggable: true }
      );
    } catch {
      return;
    }
    const { code } = await deleteStockTake(row.id);
    message(code === 0 ? "删除成功" : "删除失败", {
      type: code === 0 ? "success" : "error"
    });
    if (code === 0) {
      if (dataList.value.length === 1 && pagination.currentPage > 1) {
        pagination.currentPage -= 1;
      }
      onFetch();
    }
  }

  onMounted(() => {
    onFetch();
  });

  return {
    form,
    loading,
    columns,
    dataList,
    pagination,
    hasData,
    onFetch,
    onSearch,
    onReset,
    handleSizeChange,
    handleCurrentChange,
    handleDelete
  };
}
