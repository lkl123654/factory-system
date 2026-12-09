import { ref, reactive, onMounted } from "vue";
import type { Ref } from "vue";
import type { PaginationProps } from "@pureadmin/table";
import { getStockList, getStockStats, getStockMoves } from "./api";
import type { StockMove, StockRow, StockStats } from "./types";

export function useStock(_tableRef?: Ref) {
  const form = reactive({
    keyword: "",
    warehouse: "",
    lowOnly: false
  });

  const loading = ref(false);
  const dataList = ref<StockRow[]>([]);
  const stats = ref<StockStats>({
    kindCount: 0,
    totalQty: 0,
    lowCount: 0,
    warehouseCount: 0,
    monthOut: 0
  });

  const movesVisible = ref(false);
  const movesLoading = ref(false);
  const moves = ref<StockMove[]>([]);
  const currentRow = ref<StockRow | null>(null);

  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    {
      label: "物料编码",
      prop: "materialCode",
      minWidth: 140,
      fixed: "left"
    },
    {
      label: "物料名称 / 规格",
      prop: "materialName",
      minWidth: 180,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.materialName}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.spec}
          </div>
        </div>
      )
    },
    {
      label: "仓库",
      prop: "warehouse",
      width: 120
    },
    {
      label: "批次号 / 库位",
      prop: "batchNo",
      minWidth: 170,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.batchNo}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.location}
          </div>
        </div>
      )
    },
    {
      label: "在库数量",
      prop: "qty",
      width: 130,
      cellRenderer: ({ row }) => (
        <span
          class={
            row.qty < row.safetyQty
              ? "font-medium text-red-500"
              : "font-medium text-green-600"
          }
        >
          {row.qty} {row.unit}
        </span>
      )
    },
    {
      label: "安全库存",
      prop: "safetyQty",
      width: 100,
      cellRenderer: ({ row }) => (
        <span class="text-[rgba(42,46,54,0.65)] dark:text-[rgba(220,220,242,0.65)]">
          {row.safetyQty} {row.unit}
        </span>
      )
    },
    {
      label: "状态",
      prop: "status",
      width: 100,
      cellRenderer: ({ row, props }) =>
        row.qty < row.safetyQty ? (
          <el-tag size={props.size} type="danger">
            低于安全库存
          </el-tag>
        ) : (
          <el-tag size={props.size} type="success">
            正常
          </el-tag>
        )
    },
    {
      label: "更新时间",
      prop: "updatedAt",
      width: 140
    },
    {
      label: "操作",
      fixed: "right",
      width: 120,
      slot: "operation"
    }
  ];

  async function onFetch() {
    loading.value = true;
    try {
      const { data } = await getStockList({
        keyword: form.keyword,
        warehouse: form.warehouse,
        lowOnly: form.lowOnly,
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
    const { data } = await getStockStats();
    if (data) stats.value = data;
  }

  function onSearch() {
    pagination.currentPage = 1;
    onFetch();
  }

  function onReset() {
    form.keyword = "";
    form.warehouse = "";
    form.lowOnly = false;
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

  async function openMoves(row: StockRow) {
    currentRow.value = row;
    movesVisible.value = true;
    movesLoading.value = true;
    try {
      const { data } = await getStockMoves({
        materialCode: row.materialCode,
        batchNo: row.batchNo,
        warehouse: row.warehouse
      });
      moves.value = data ?? [];
    } finally {
      movesLoading.value = false;
    }
  }

  function refresh() {
    onFetch();
    fetchStats();
  }

  onMounted(refresh);

  return {
    form,
    loading,
    columns,
    dataList,
    stats,
    pagination,
    movesVisible,
    movesLoading,
    moves,
    currentRow,
    onSearch,
    onReset,
    onFetch,
    refresh,
    handleSizeChange,
    handleCurrentChange,
    openMoves
  };
}
