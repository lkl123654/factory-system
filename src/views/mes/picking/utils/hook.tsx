import { ref, reactive, onMounted } from "vue";
import type { Ref } from "vue";
import type { PaginationProps } from "@pureadmin/table";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import { hasPerm } from "@/utils/perm";
import {
  getPickingList,
  submitPicking,
  issuePicking,
  deletePicking
} from "./api";
import type { PickingRow } from "./types";

export const statusMap: Record<string, { text: string; type: string }> = {
  draft: { text: "草稿", type: "info" },
  pending: { text: "待发料", type: "warning" },
  issued: { text: "已发料", type: "success" },
  void: { text: "已作废", type: "danger" }
};

export function usePicking(_tableRef?: Ref) {
  const form = reactive({
    keyword: "",
    status: "",
    workshop: ""
  });

  const loading = ref(false);
  const dataList = ref<PickingRow[]>([]);
  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    { label: "领料单号", prop: "docNo", minWidth: 165, fixed: "left" },
    {
      label: "工单 / 产品",
      prop: "workOrderNo",
      minWidth: 170,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.workOrderNo}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.productName || "-"}
          </div>
        </div>
      )
    },
    { label: "车间", prop: "workshop", minWidth: 110 },
    {
      label: "领料人 / 日期",
      prop: "picker",
      minWidth: 130,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.picker}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.pickDate}
          </div>
        </div>
      )
    },
    {
      label: "明细 / 数量",
      prop: "totalQty",
      minWidth: 110,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.totalQty} 件</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.items.length} 行明细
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
      label: "发料人 / 时间",
      prop: "auditor",
      minWidth: 140,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.auditor || "-"}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.issueTime || "-"}
          </div>
        </div>
      )
    },
    {
      label: "操作",
      prop: "operation",
      width: 320,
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
      } = await getPickingList({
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
    form.workshop = "";
    onSearch();
  }

  async function handleSubmitDoc(row: PickingRow) {
    const { code, message: msg } = await submitPicking(row.id);
    if (code === 0) {
      message(msg, { type: "success" });
      onFetch();
    } else {
      message(msg, { type: "error", duration: 6000 });
    }
  }

  async function handleIssue(row: PickingRow) {
    try {
      await ElMessageBox.confirm(
        `确认给「${row.workshop}」发料吗？共 ${row.totalQty} 件，发料后立即扣减库存并写入台账流水。`,
        "发料确认",
        {
          type: "warning",
          confirmButtonText: "确认发料",
          cancelButtonText: "取消"
        }
      );
    } catch {
      return;
    }
    const { code, message: msg } = await issuePicking(row.id);
    if (code === 0) {
      message(msg, { type: "success" });
      onFetch();
    } else {
      message(msg, { type: "error", duration: 6000 });
    }
  }

  async function handleDelete(row: PickingRow) {
    try {
      await ElMessageBox.confirm(
        `确认删除领料单 ${row.docNo} 吗？只有草稿能删。`,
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
    const { code, message: msg } = await deletePicking(row.id);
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

  const canCreate = hasPerm("mes:picking:create");
  const canSubmit = hasPerm("mes:picking:submit");
  const canIssue = hasPerm("mes:picking:issue");
  const canDelete = hasPerm("mes:picking:delete");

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
    handleIssue,
    handleDelete,
    handleSizeChange,
    handleCurrentChange,
    canCreate,
    canSubmit,
    canIssue,
    canDelete
  };
}
