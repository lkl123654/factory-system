import { ref, reactive, onMounted } from "vue";
import { ElMessageBox } from "element-plus";
import type { PaginationProps } from "@pureadmin/table";
import { message } from "@/utils/message";
import {
  confirmSalesOrder,
  deleteSalesOrder,
  getSalesList,
  getSalesStats,
  voidSalesOrder
} from "./api";
import type { SalesOrder, SalesStats, SalesStatus } from "./types";

export const salesStatusMap: Record<
  SalesStatus,
  { text: string; type: "primary" | "success" | "warning" | "danger" | "info" }
> = {
  draft: { text: "草稿", type: "info" },
  confirmed: { text: "已确认", type: "primary" },
  scheduled: { text: "已排产", type: "warning" },
  producing: { text: "生产中", type: "primary" },
  done: { text: "已完结", type: "success" },
  void: { text: "已作废", type: "danger" }
};

export function useSalesOrder() {
  const loading = ref(false);
  const dataList = ref<SalesOrder[]>([]);
  const stats = ref<SalesStats>({
    total: 0,
    pending: 0,
    scheduled: 0,
    amount: 0,
    overdue: 0
  });
  const form = reactive({
    keyword: "",
    status: ""
  });
  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  async function onFetch() {
    loading.value = true;
    try {
      const { data } = await getSalesList({
        keyword: form.keyword,
        status: form.status,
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
    const { data } = await getSalesStats();
    stats.value = data;
  }

  function refresh() {
    onFetch();
    fetchStats();
  }

  function onSearch() {
    pagination.currentPage = 1;
    refresh();
  }

  function onReset() {
    form.keyword = "";
    form.status = "";
    pagination.currentPage = 1;
    refresh();
  }

  function handleSizeChange(size: number) {
    pagination.pageSize = size;
    pagination.currentPage = 1;
    refresh();
  }

  function handleCurrentChange(page: number) {
    pagination.currentPage = page;
    onFetch();
  }

  async function handleConfirm(row: SalesOrder) {
    await ElMessageBox.confirm(
      `确认订单 ${row.orderNo} 吗？确认后就可以转生产工单了。`,
      "确认订单",
      { type: "warning", draggable: true }
    );
    const { code, message: msg } = await confirmSalesOrder(row.id);
    message(msg, { type: code === 0 ? "success" : "error" });
    if (code === 0) refresh();
  }

  async function handleVoid(row: SalesOrder) {
    await ElMessageBox.confirm(
      `作废订单 ${row.orderNo} 吗？作废后不能再转工单。`,
      "作废订单",
      { type: "warning", draggable: true }
    );
    const { code, message: msg } = await voidSalesOrder(row.id);
    message(msg, { type: code === 0 ? "success" : "error" });
    if (code === 0) refresh();
  }

  async function handleDelete(row: SalesOrder) {
    await ElMessageBox.confirm(
      `确认删除销售订单 ${row.orderNo} 吗？只有草稿订单能删。`,
      "删除订单",
      { type: "warning", draggable: true }
    );
    const { code, message: msg } = await deleteSalesOrder(row.id);
    message(msg, { type: code === 0 ? "success" : "error" });
    if (code === 0) {
      if (dataList.value.length === 1 && pagination.currentPage > 1) {
        pagination.currentPage -= 1;
      }
      refresh();
    }
  }

  const columns: TableColumnList = [
    {
      label: "销售订单号",
      prop: "orderNo",
      minWidth: 145,
      fixed: "left"
    },
    {
      label: "客户 / 联系人",
      prop: "customer",
      minWidth: 165,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.customer}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.contact || "—"} · {row.customerPo || "无客户单号"}
          </div>
        </div>
      )
    },
    {
      label: "产品 / 明细",
      prop: "items",
      minWidth: 190,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.items?.[0]?.productName || "—"}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.items?.length || 0} 项 · 共 {row.totalQty} 件
          </div>
        </div>
      )
    },
    {
      label: "金额(元)",
      prop: "totalAmount",
      minWidth: 110,
      align: "right",
      formatter: ({ totalAmount }) =>
        Number(totalAmount || 0).toLocaleString("zh-CN")
    },
    {
      label: "交期",
      prop: "deliveryDate",
      minWidth: 110
    },
    {
      label: "交货进度",
      prop: "doneQty",
      minWidth: 105,
      align: "center",
      cellRenderer: ({ row }) => (
        <span class="whitespace-nowrap">
          {row.doneQty || 0} / {row.totalQty}
        </span>
      )
    },
    {
      label: "状态",
      prop: "status",
      minWidth: 90,
      cellRenderer: ({ row, props }) => (
        <el-tag size={props.size} type={salesStatusMap[row.status]?.type}>
          {salesStatusMap[row.status]?.text || row.status}
        </el-tag>
      )
    },
    {
      label: "业务员",
      prop: "salesman",
      minWidth: 90
    },
    {
      label: "操作",
      fixed: "right",
      width: 300,
      slot: "operation"
    }
  ];

  onMounted(() => {
    refresh();
  });

  return {
    loading,
    dataList,
    stats,
    form,
    pagination,
    columns,
    onFetch,
    refresh,
    onSearch,
    onReset,
    handleSizeChange,
    handleCurrentChange,
    handleConfirm,
    handleVoid,
    handleDelete
  };
}
