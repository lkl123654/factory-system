import { ref, reactive, onMounted } from "vue";
import type { Ref } from "vue";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import type { PaginationProps } from "@pureadmin/table";
import {
  getInspectionList,
  deleteInspection,
  submitInspection,
  judgeInspection
} from "./api";
import type {
  InspectionDoc,
  InspectionSourceType,
  InspectionStatus
} from "./types";

export const sourceTypeMap: Record<
  InspectionSourceType,
  { label: string; type: string }
> = {
  incoming: { label: "来料检验", type: "primary" },
  first: { label: "首件检验", type: "warning" },
  patrol: { label: "巡检", type: "info" },
  final: { label: "成品终检", type: "success" }
};

export const statusMap: Record<
  InspectionStatus,
  { label: string; type: string }
> = {
  draft: { label: "草稿", type: "info" },
  waiting: { label: "待检验", type: "warning" },
  passed: { label: "合格", type: "success" },
  failed: { label: "不合格", type: "danger" }
};

export const defectCodes = [
  "尺寸超差",
  "表面划伤",
  "毛刺未清",
  "装夹变形",
  "刀具磨损",
  "材料缺陷",
  "其他"
];

export function useInspection(_tableRef?: Ref) {
  const form = reactive({
    keyword: "",
    status: "",
    sourceType: ""
  });

  const loading = ref(false);
  const dataList = ref<InspectionDoc[]>([]);

  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    { label: "检验单号", prop: "inspNo", minWidth: 150, fixed: "left" },
    {
      label: "类型",
      prop: "sourceType",
      width: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          type={
            (sourceTypeMap[row.sourceType as InspectionSourceType]?.type ??
              "info") as any
          }
          effect="plain"
        >
          {sourceTypeMap[row.sourceType as InspectionSourceType]?.label ??
            row.sourceType}
        </el-tag>
      )
    },
    { label: "来源单号", prop: "sourceNo", minWidth: 130 },
    {
      label: "物料 / 规格",
      prop: "materialName",
      minWidth: 170,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.materialName}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.spec}
          </div>
        </div>
      )
    },
    { label: "批次号", prop: "batchNo", width: 140 },
    {
      label: "检验数 / 抽样",
      prop: "qty",
      width: 110,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.qty} 件</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            抽样 {row.sampleQty}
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
          <div class="text-green-600">{row.okQty}</div>
          <div class={row.ngQty ? "text-red-500" : ""}>不良 {row.ngQty}</div>
        </div>
      )
    },
    {
      label: "检验员 / 时间",
      prop: "inspector",
      minWidth: 140,
      cellRenderer: ({ row }) => (
        <div class="leading-5">
          <div>{row.inspector || "-"}</div>
          <div class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">
            {row.inspTime || "-"}
          </div>
        </div>
      )
    },
    {
      label: "状态",
      prop: "status",
      width: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          type={
            (statusMap[row.status as InspectionStatus]?.type ?? "info") as any
          }
        >
          {statusMap[row.status as InspectionStatus]?.label ?? row.status}
        </el-tag>
      )
    },
    {
      label: "操作",
      fixed: "right",
      width: 240,
      slot: "operation"
    }
  ];

  async function onFetch() {
    loading.value = true;
    try {
      const { data } = await getInspectionList({
        keyword: form.keyword,
        status: form.status as InspectionStatus | "",
        sourceType: form.sourceType as InspectionSourceType | "",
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
    form.sourceType = "";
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

  async function handleSubmitDoc(row: InspectionDoc) {
    await ElMessageBox.confirm(
      `确认将 ${row.inspNo} 提交待检验？提交后明细不可修改。`,
      "提交待检验",
      {
        type: "warning",
        confirmButtonText: "确认提交",
        cancelButtonText: "取消"
      }
    );
    const { code, message: msg } = await submitInspection(row.id);
    message(msg, { type: code === 0 ? "success" : "error" });
    onFetch();
  }

  async function handleJudge(payload: {
    id: number;
    ngQty: number;
    defectCode?: string;
    remark?: string;
  }) {
    const { code, message: msg } = await judgeInspection(payload);
    message(msg, { type: code === 0 ? "success" : "error" });
    if (code === 0) onFetch();
    return code;
  }

  async function handleDelete(row: InspectionDoc) {
    await ElMessageBox.confirm(
      `确认删除检验单 ${row.inspNo} 吗？`,
      "删除确认",
      {
        type: "warning",
        confirmButtonText: "确认删除",
        cancelButtonText: "取消"
      }
    );
    const { code, message: msg } = await deleteInspection(row.id);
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
    handleJudge,
    handleDelete
  };
}
