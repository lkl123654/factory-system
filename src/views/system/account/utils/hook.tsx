import { ref, reactive, onMounted } from "vue";
import type { Ref } from "vue";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import type { PaginationProps } from "@pureadmin/table";
import {
  getUserList,
  deleteUser,
  toggleUser,
  resetPassword,
  getRoleOptions
} from "./api";
import type { RoleOption, SysUser } from "./types";

export function useAccount(_tableRef?: Ref) {
  const form = reactive({
    keyword: "",
    role: "",
    enabled: ""
  });

  const loading = ref(false);
  const dataList = ref<SysUser[]>([]);
  const roleOptions = ref<RoleOption[]>([]);

  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    { label: "登录账号", prop: "username", minWidth: 130, fixed: "left" },
    { label: "姓名", prop: "nickname", minWidth: 110 },
    { label: "部门", prop: "dept", minWidth: 110 },
    {
      label: "角色",
      prop: "roleNames",
      minWidth: 170,
      cellRenderer: ({ row }) => <span>{row.roleNames || "-"}</span>
    },
    {
      label: "权限数",
      prop: "permissionCount",
      width: 90,
      cellRenderer: ({ row }) => (
        <span>
          {row.permissionCount === 999 ? "全部" : row.permissionCount}
        </span>
      )
    },
    { label: "手机号", prop: "phone", minWidth: 110 },
    {
      label: "状态",
      prop: "enabled",
      width: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          type={row.enabled ? "success" : "info"}
          effect="plain"
        >
          {row.enabled ? "启用" : "停用"}
        </el-tag>
      )
    },
    { label: "创建时间", prop: "createdAt", minWidth: 140 },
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
      const { data } = await getUserList({
        keyword: form.keyword,
        role: form.role,
        enabled: form.enabled,
        currentPage: pagination.currentPage,
        pageSize: pagination.pageSize
      });
      dataList.value = data.list ?? [];
      pagination.total = data.total ?? 0;
    } finally {
      loading.value = false;
    }
  }

  async function fetchRoleOptions() {
    const { data } = await getRoleOptions();
    roleOptions.value = data ?? [];
  }

  function onSearch() {
    pagination.currentPage = 1;
    onFetch();
  }

  function onReset() {
    form.keyword = "";
    form.role = "";
    form.enabled = "";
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

  async function handleToggle(row: SysUser) {
    const next = !row.enabled;
    await ElMessageBox.confirm(
      next
        ? `确认启用账号 ${row.username}？启用后可以正常登录。`
        : `确认停用账号 ${row.username}？停用后该账号无法登录，已登录的会话会在下次请求时失效。`,
      next ? "启用账号" : "停用账号",
      {
        type: "warning",
        confirmButtonText: next ? "确认启用" : "确认停用",
        cancelButtonText: "取消"
      }
    );
    const { code, message: msg } = await toggleUser(row.id, next);
    message(msg, { type: code === 0 ? "success" : "error" });
    onFetch();
  }

  async function handleResetPassword(row: SysUser) {
    const { value } = await ElMessageBox.prompt(
      `给账号 ${row.username} 设置新密码（8-18 位，前端按规则校验）`,
      "重置密码",
      {
        confirmButtonText: "确认重置",
        cancelButtonText: "取消",
        inputType: "password",
        inputPlaceholder: "请输入 8-18 位新密码",
        inputValidator: (val: string) => {
          if (!val) return "密码不能为空";
          if (val.length < 8 || val.length > 18) return "密码长度需 8-18 位";
          return true;
        }
      }
    );
    const { code, message: msg } = await resetPassword(row.id, value);
    message(msg, { type: code === 0 ? "success" : "error" });
  }

  async function handleDelete(row: SysUser) {
    await ElMessageBox.confirm(
      `确认删除账号 ${row.username} 吗？删除后该账号无法登录，操作不可恢复。`,
      "删除确认",
      {
        type: "warning",
        confirmButtonText: "确认删除",
        cancelButtonText: "取消"
      }
    );
    const { code, message: msg } = await deleteUser(row.id);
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
    fetchRoleOptions();
  });

  return {
    form,
    loading,
    columns,
    dataList,
    roleOptions,
    pagination,
    onSearch,
    onReset,
    onFetch,
    handleSizeChange,
    handleCurrentChange,
    handleToggle,
    handleResetPassword,
    handleDelete
  };
}
