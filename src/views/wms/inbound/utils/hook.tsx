import { ref, reactive, onMounted } from "vue";
import type { Ref } from "vue";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import type { PaginationProps } from "@pureadmin/table";
import {
  getInboundList,
  deleteInbound,
  submitInbound,
  auditInbound
} from "./api";
import type { InboundDoc, InboundStatus, InboundType } from "./types";

export const typeMap: Record<InboundType, { label: string; type: string }> = {
  purchase: { label: "采购入库", type: "primary" },
  finished: { label: "完工入库", type: "success" },
  outsource: { label: "委外回厂", type: "warning" },
  return: { label: "退货入库", type: "danger" },
  gain: { label: "盘盈入库", type: "info" }
};

export const statusMap: Record<InboundStatus, { label: string; type: string }> =
  {
    draft: { label: "草稿", type: "info" },
    pending: { label: "待检", type: "warning" },
    stocked: { label: "已入库", type: "success" },
    void: { label: "已作废", type: "danger" }
  };

export function useInbound(_tableRef?: Ref) {
  const form = reactive({
    keyword: "",
    type: "",
    status: ""
  });

  const loading = ref(false);
  const dataList = ref<InboundDoc[]>([]);

  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    {
      label: "入库单号",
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
          type={(typeMap[row.type as InboundType]?.type ?? "info") as any}
          effect="plain"
        >
          {typeMap[row.type as InboundType]?.label ?? row.type}
        </el-tag>
      )
    },
    {
      label: "来源单号",
      prop: "sourceNo",
      minWidth: 150
    },
    {
      label: "仓库",
      prop: "warehouse",
      width: 120
    },
    {
      label: "往来单位",
      prop: "partner",
      minWidth: 160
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
          type={(statusMap[row.status as InboundStatus]?.type ?? "info") as any}
        >
          {statusMap[row.status as InboundStatus]?.label ?? row.status}
        </el-tag>
      )
    },
    {
      label: "操作",
      fixed: "right",
      width: 320,
      slot: "operation"
    }
  ];

  async function onFetch() {
    loading.value = true;
    try {
      const { data } = await getInboundList({
        keyword: form.keyword,
        type: form.type as InboundType | "",
        status: form.status as InboundStatus | "",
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

  async function handleSubmitDoc(row: InboundDoc) {
    await ElMessageBox.confirm(
      `确认将 ${row.docNo} 提交待检？提交后明细不可修改，需质检确认才能入库。`,
      "提交待检",
      {
        type: "warning",
        confirmButtonText: "确认提交",
        cancelButtonText: "取消"
      }
    );
    const { code, message: msg } = await submitInbound(row.id);
    message(msg, { type: code === 0 ? "success" : "error" });
    onFetch();
  }

  async function handleAudit(row: InboundDoc) {
    await ElMessageBox.confirm(
      `质检确认 ${row.docNo} 合格并入库？该操作会把合格数量写入库存台账。`,
      "审核入库",
      {
        type: "warning",
        confirmButtonText: "确认入库",
        cancelButtonText: "取消"
      }
    );
    const { code, message: msg } = await auditInbound(row.id);
    message(msg, { type: code === 0 ? "success" : "error" });
    onFetch();
  }

  async function handleDelete(row: InboundDoc) {
    await ElMessageBox.confirm(`确认删除入库单 ${row.docNo} 吗？`, "删除确认", {
      type: "warning",
      confirmButtonText: "确认删除",
      cancelButtonText: "取消"
    });
    const { code, message: msg } = await deleteInbound(row.id);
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
