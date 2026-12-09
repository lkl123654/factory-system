import { ref, reactive, onMounted } from "vue";
import type { Ref } from "vue";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import type { PaginationProps } from "@pureadmin/table";
import {
  getOutboundList,
  deleteOutbound,
  submitOutbound,
  auditOutbound
} from "./api";
import type { OutboundDoc, OutboundStatus, OutboundType } from "./types";

export const typeMap: Record<OutboundType, { label: string; type: string }> = {
  issue: { label: "生产领料", type: "primary" },
  sale: { label: "销售发货", type: "success" },
  scrap: { label: "报废出库", type: "danger" },
  transfer: { label: "调拨出库", type: "warning" },
  return: { label: "退货出库", type: "info" }
};

export const statusMap: Record<
  OutboundStatus,
  { label: string; type: string }
> = {
  draft: { label: "草稿", type: "info" },
  pending: { label: "待出库", type: "warning" },
  outed: { label: "已出库", type: "success" },
  void: { label: "已作废", type: "danger" }
};

export function useOutbound(_tableRef?: Ref) {
  const form = reactive({
    keyword: "",
    type: "",
    status: ""
  });

  const loading = ref(false);
  const dataList = ref<OutboundDoc[]>([]);

  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    {
      label: "出库单号",
      prop: "docNo",
      minWidth: 150,
      fixed: "left"
    },
    {
      label: "类型",
      prop: "type",
      width: 110,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          type={(typeMap[row.type as OutboundType]?.type ?? "info") as any}
          effect="plain"
        >
          {typeMap[row.type as OutboundType]?.label ?? row.type}
        </el-tag>
      )
    },
    {
      label: "领用部门 / 收货人",
      prop: "dept",
      minWidth: 170,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.dept}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.receiver}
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
      label: "明细 / 数量",
      prop: "totalQty",
      width: 120,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.totalQty} 件</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.items?.length ?? 0} 行明细
          </div>
        </div>
      )
    },
    {
      label: "金额(元)",
      prop: "totalAmount",
      width: 120,
      cellRenderer: ({ row }) => (
        <span>{Number(row.totalAmount).toLocaleString()}</span>
      )
    },
    {
      label: "单据日期",
      prop: "docDate",
      width: 110
    },
    {
      label: "状态",
      prop: "status",
      width: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          type={
            (statusMap[row.status as OutboundStatus]?.type ?? "info") as any
          }
        >
          {statusMap[row.status as OutboundStatus]?.label ?? row.status}
        </el-tag>
      )
    },
    {
      label: "操作",
      fixed: "right",
      width: 300,
      slot: "operation"
    }
  ];

  async function onFetch() {
    loading.value = true;
    try {
      const { data } = await getOutboundList({
        keyword: form.keyword,
        type: form.type as OutboundType | "",
        status: form.status as OutboundStatus | "",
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
    form.type = "";
    form.status = "";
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

  async function handleSubmitDoc(row: OutboundDoc) {
    await ElMessageBox.confirm(
      `确认将 ${row.docNo} 提交出库？提交时会校验可用库存，不足会拒绝。`,
      "提交出库",
      {
        type: "warning",
        confirmButtonText: "确认提交",
        cancelButtonText: "取消"
      }
    );
    const { code, message: msg } = await submitOutbound(row.id);
    message(msg, { type: code === 0 ? "success" : "error" });
    onFetch();
  }

  async function handleAudit(row: OutboundDoc) {
    await ElMessageBox.confirm(
      `确认 ${row.docNo} 审核出库？该操作会按批次扣减库存台账。`,
      "审核出库",
      {
        type: "warning",
        confirmButtonText: "确认出库",
        cancelButtonText: "取消"
      }
    );
    const { code, message: msg } = await auditOutbound(row.id);
    message(msg, { type: code === 0 ? "success" : "error" });
    onFetch();
  }

  async function handleDelete(row: OutboundDoc) {
    await ElMessageBox.confirm(`确认删除出库单 ${row.docNo} 吗？`, "删除确认", {
      type: "warning",
      confirmButtonText: "确认删除",
      cancelButtonText: "取消"
    });
    const { code, message: msg } = await deleteOutbound(row.id);
    message(msg, { type: code === 0 ? "success" : "error" });
    if (
      code === 0 &&
      dataList.value.length === 1 &&
      pagination.currentPage > 1
    ) {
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
    handleSubmitDoc,
    handleAudit,
    handleDelete
  };
}
