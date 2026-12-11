import { ref, reactive, onMounted } from "vue";
import type { Ref } from "vue";
import type { PaginationProps } from "@pureadmin/table";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import { hasPerm } from "@/utils/perm";
import { getShiftList, submitShift, deleteShift } from "./api";
import type { ShiftRow } from "./types";

export const shiftMap: Record<string, { text: string; type: string }> = {
  day: { text: "白班", type: "primary" },
  middle: { text: "中班", type: "warning" },
  night: { text: "夜班", type: "info" }
};

export const statusMap: Record<string, { text: string; type: string }> = {
  draft: { text: "草稿", type: "info" },
  submitted: { text: "已交班", type: "success" }
};

export function useShift(_tableRef?: Ref) {
  const form = reactive({
    keyword: "",
    status: "",
    shiftKey: ""
  });

  const loading = ref(false);
  const dataList = ref<ShiftRow[]>([]);
  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    { label: "交接单号", prop: "docNo", minWidth: 165, fixed: "left" },
    {
      label: "日期 / 班次",
      prop: "handoverDate",
      minWidth: 130,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.handoverDate}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {shiftMap[row.shiftKey]?.text || row.shiftKey}
          </div>
        </div>
      )
    },
    { label: "车间", prop: "workshop", minWidth: 110 },
    {
      label: "交班 → 接班",
      prop: "giver",
      minWidth: 150,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>
            {row.giver} → {row.taker}
          </div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            签收时间 {row.submittedAt || "-"}
          </div>
        </div>
      )
    },
    {
      label: "本班产量",
      prop: "okQty",
      minWidth: 110,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div class="text-[#67c23a]">{row.okQty} 合格</div>
          <div class={row.ngQty ? "text-[#f56c6c]" : "text-xs"}>
            {row.ngQty} 不良
          </div>
        </div>
      )
    },
    {
      label: "在制工单",
      prop: "orders",
      minWidth: 120,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.orders.length ? row.orders[0]!.orderNo : "无"}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.orders.length > 1
              ? `另有 ${row.orders.length - 1} 张机上单`
              : row.orders.length
                ? row.orders[0]!.machine
                : "-"}
          </div>
        </div>
      )
    },
    {
      label: "状态",
      prop: "status",
      minWidth: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          type={statusMap[row.status]?.type as any}
          effect="plain"
        >
          {statusMap[row.status]?.text || row.status}
        </el-tag>
      )
    },
    {
      label: "待办 / 异常",
      prop: "todo",
      minWidth: 170,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div class="truncate">{row.todo || "-"}</div>
          <div class="text-xs text-[#e6a23c]">{row.machineIssues || ""}</div>
        </div>
      )
    },
    {
      label: "操作",
      prop: "operation",
      width: 260,
      fixed: "right",
      slot: "operation"
    }
  ];

  async function onFetch() {
    loading.value = true;
    try {
      const {
        data,
        code,
        message: msg
      } = await getShiftList({
        ...form,
        currentPage: pagination.currentPage,
        pageSize: pagination.pageSize
      });
      if (code !== 0) {
        message(msg, { type: "error" });
        return;
      }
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
    form.shiftKey = "";
    onSearch();
  }

  async function handleSubmitDoc(row: ShiftRow) {
    const { code, message: msg } = await submitShift(row.id);
    if (code === 0) {
      message(msg, { type: "success" });
      onFetch();
    } else {
      message(msg, { type: "error" });
    }
  }

  async function handleDelete(row: ShiftRow) {
    try {
      await ElMessageBox.confirm(
        `确认删除交接单 ${row.docNo} 吗？草稿删掉不影响生产记录，已交班的单子不能删。`,
        "删除确认",
        {
          type: "warning",
          confirmButtonText: "确定删除",
          cancelButtonText: "取消"
        }
      );
    } catch {
      return;
    }
    const { code, message: msg } = await deleteShift(row.id);
    if (code === 0) {
      message(msg, { type: "success" });
      if (dataList.value.length === 1 && pagination.currentPage > 1) {
        pagination.currentPage -= 1;
      }
      onFetch();
    } else {
      message(msg, { type: "error" });
    }
  }

  function handleSizeChange(val: number) {
    pagination.pageSize = val;
    onFetch();
  }

  function handleCurrentChange(val: number) {
    pagination.currentPage = val;
    onFetch();
  }

  const canCreate = hasPerm("mes:shift:create");
  const canSubmit = hasPerm("mes:shift:submit");
  const canDelete = hasPerm("mes:shift:delete");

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
    handleSubmitDoc,
    handleDelete,
    handleSizeChange,
    handleCurrentChange,
    canCreate,
    canSubmit,
    canDelete
  };
}
