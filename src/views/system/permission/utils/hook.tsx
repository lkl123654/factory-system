import { ref, reactive, onMounted } from "vue";
import type { Ref } from "vue";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import type { PaginationProps } from "@pureadmin/table";
import { getRoleList, deleteRole } from "./api";
import type { SysRole } from "./types";

export function usePermission(_tableRef?: Ref) {
  const form = reactive({ keyword: "" });

  const loading = ref(false);
  const dataList = ref<SysRole[]>([]);

  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 20,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    {
      label: "角色名称",
      prop: "name",
      minWidth: 140,
      cellRenderer: ({ row }) => (
        <div class="flex items-center gap-1">
          <span>{row.name}</span>
          {row.builtin ? (
            <el-tag size="small" type="warning" effect="plain">
              内置
            </el-tag>
          ) : null}
        </div>
      )
    },
    { label: "角色标识", prop: "key", minWidth: 120 },
    { label: "说明", prop: "description", minWidth: 220 },
    {
      label: "权限数",
      prop: "permissionCount",
      width: 100,
      cellRenderer: ({ row }) => (
        <span>
          {row.permissionCount === "全部" ? "全部权限" : row.permissionCount}
        </span>
      )
    },
    {
      label: "使用人数",
      prop: "userCount",
      width: 100,
      cellRenderer: ({ row }) => <span>{row.userCount} 人</span>
    },
    { label: "创建时间", prop: "createdAt", minWidth: 140 },
    {
      label: "操作",
      fixed: "right",
      width: 170,
      slot: "operation"
    }
  ];

  async function onFetch() {
    loading.value = true;
    try {
      const { data } = await getRoleList({
        keyword: form.keyword,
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

  async function handleDelete(row: SysRole) {
    await ElMessageBox.confirm(
      `确认删除角色「${row.name}」吗？如果还有用户在用，需要先把这些用户的角色改掉。`,
      "删除确认",
      {
        type: "warning",
        confirmButtonText: "确认删除",
        cancelButtonText: "取消"
      }
    );
    const { code, message: msg } = await deleteRole(row.id);
    message(msg, { type: code === 0 ? "success" : "error" });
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
