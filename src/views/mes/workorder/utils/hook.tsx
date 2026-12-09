import { ref, reactive, onMounted } from "vue";
import type { Ref } from "vue";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import type { PaginationProps } from "@pureadmin/table";
import { getWorkOrderList, deleteWorkOrder } from "./api";
import type { WorkOrder } from "./types";

/** 状态字典：前端只做展示与按钮可用性判断，真正的流转由后端状态机控制 */
export const statusMap: Record<string, { label: string; type: string }> = {
  draft: { label: "草稿", type: "info" },
  issued: { label: "已下达", type: "warning" },
  dispatched: { label: "已派工", type: "warning" },
  producing: { label: "生产中", type: "primary" },
  finished: { label: "已完工", type: "success" },
  stocked: { label: "已入库", type: "success" },
  closed: { label: "已关闭", type: "info" }
};

export const priorityMap: Record<string, { label: string; type: string }> = {
  high: { label: "紧急", type: "danger" },
  normal: { label: "普通", type: "primary" },
  low: { label: "低", type: "info" }
};

export const statusOptions = Object.keys(statusMap).map(value => ({
  value,
  label: statusMap[value]!.label
}));

export const priorityOptions = Object.keys(priorityMap).map(value => ({
  value,
  label: priorityMap[value]!.label
}));

export function useWorkOrder(_tableRef?: Ref) {
  const form = reactive({
    keyword: "",
    status: "",
    priority: ""
  });

  const loading = ref(false);
  const dataList = ref<WorkOrder[]>([]);

  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    {
      type: "selection",
      width: 55,
      align: "left",
      fixed: "left"
    },
    {
      label: "工单号",
      prop: "orderNo",
      minWidth: 150,
      fixed: "left"
    },
    {
      label: "客户 / 订单号",
      prop: "customer",
      minWidth: 180,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.customer}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.customerOrderNo}
          </div>
        </div>
      )
    },
    {
      label: "产品",
      prop: "productName",
      minWidth: 200,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.productName}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.productCode} / 图号 {row.drawingNo}
          </div>
        </div>
      )
    },
    {
      label: "完工进度",
      prop: "finishedQty",
      minWidth: 150,
      cellRenderer: ({ row }) => {
        const pct = row.qty
          ? Math.min(Math.round((row.finishedQty / row.qty) * 100), 100)
          : 0;
        return (
          <div>
            <div class="text-xs">
              {row.finishedQty} / {row.qty}
            </div>
            <el-progress percentage={pct} stroke-width={4} show-text={false} />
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
          type={(statusMap[row.status]?.type ?? "info") as any}
          effect="plain"
        >
          {statusMap[row.status]?.label ?? row.status}
        </el-tag>
      )
    },
    {
      label: "优先级",
      prop: "priority",
      width: 90,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          type={(priorityMap[row.priority]?.type ?? "info") as any}
        >
          {priorityMap[row.priority]?.label ?? row.priority}
        </el-tag>
      )
    },
    {
      label: "计划开工 / 完工",
      prop: "planStart",
      minWidth: 150,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.planStart}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            完工 {row.planEnd}
          </div>
        </div>
      )
    },
    {
      label: "机台 / 责任人",
      prop: "machine",
      minWidth: 120,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.machine || "-"}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.owner || "-"}
          </div>
        </div>
      )
    },
    {
      label: "操作",
      fixed: "right",
      width: 230,
      slot: "operation"
    }
  ];

  async function onFetch() {
    loading.value = true;
    try {
      const { data } = await getWorkOrderList({
        keyword: form.keyword,
        status: form.status as any,
        priority: form.priority,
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
    form.priority = "";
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

  async function handleDelete(row: WorkOrder) {
    await ElMessageBox.confirm(
      `确认删除工单 ${row.orderNo} 吗？已下达的工单不应删除，应走关闭流程。`,
      "删除确认",
      {
        type: "warning",
        confirmButtonText: "确认删除",
        cancelButtonText: "取消"
      }
    );
    await deleteWorkOrder(row.id);
    message("删除成功", { type: "success" });
    if (dataList.value.length === 1 && pagination.currentPage > 1) {
      pagination.currentPage -= 1;
    }
    onFetch();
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
    onSearch,
    onReset,
    onFetch,
    handleSizeChange,
    handleCurrentChange,
    handleDelete
  };
}
