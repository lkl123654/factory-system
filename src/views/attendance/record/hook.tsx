import { onMounted, reactive, ref } from "vue";
import type { PaginationProps } from "@pureadmin/table";
import { message } from "@/utils/message";
import { getRecords } from "../utils/api";
import type { PunchRow } from "../utils/types";

const statusMap: Record<string, { text: string; type: string }> = {
  normal: { text: "正常", type: "success" },
  late: { text: "迟到", type: "warning" },
  early: { text: "早退", type: "warning" },
  fixed: { text: "补卡", type: "info" }
};

export const punchStatusMap = statusMap;

export function useAttendanceRecord() {
  const loading = ref(false);
  const dataList = ref<PunchRow[]>([]);
  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 20,
    currentPage: 1,
    background: true
  });
  const form = reactive({
    date: "",
    dept: "",
    status: "",
    keyword: ""
  });

  const columns: TableColumnList = [
    { label: "打卡时间", prop: "punchTime", minWidth: 150 },
    { label: "工号", prop: "empCode", width: 90 },
    { label: "姓名", prop: "name", width: 90 },
    { label: "部门", prop: "dept", minWidth: 120 },
    {
      label: "类型",
      prop: "type",
      width: 90,
      cellRenderer: ({ row }) => (
        <el-tag size="small" type={row.type === "in" ? "success" : "info"}>
          {row.type === "in" ? "上班" : "下班"}
        </el-tag>
      )
    },
    {
      label: "状态",
      prop: "status",
      width: 90,
      cellRenderer: ({ row }) => (
        <el-tag size="small" type={statusMap[row.status]?.type as any}>
          {statusMap[row.status]?.text || row.status}
        </el-tag>
      )
    },
    { label: "打卡设备", prop: "deviceSn", minWidth: 160 },
    { label: "方式", prop: "mode", width: 80 },
    {
      label: "备注",
      prop: "remark",
      minWidth: 140,
      formatter: row => row.remark || "-"
    }
  ];

  async function onFetch() {
    loading.value = true;
    try {
      const { code, data } = await getRecords({
        date: form.date || undefined,
        dept: form.dept || undefined,
        status: form.status || undefined,
        keyword: form.keyword || undefined,
        currentPage: pagination.currentPage,
        pageSize: pagination.pageSize
      });
      if (code !== 0) {
        message("查询失败：" + (data as any)?.message, { type: "error" });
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
    form.date = "";
    form.dept = "";
    form.status = "";
    form.keyword = "";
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

  onMounted(onFetch);

  return {
    loading,
    form,
    columns,
    dataList,
    pagination,
    onFetch,
    onSearch,
    onReset,
    handleSizeChange,
    handleCurrentChange
  };
}
