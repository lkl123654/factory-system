<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import { hasPerm } from "@/utils/perm";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import AddFill from "~icons/ri/add-circle-line";
import Refresh from "~icons/ep/refresh";
import { getEmployees, saveEmployee, toggleEmployee } from "../utils/api";
import type { EmployeeRow } from "../utils/types";

defineOptions({ name: "AttEmployee" });

const loading = ref(false);
const list = ref<EmployeeRow[]>([]);
const deptOptions = ref<string[]>([]);
const form = reactive({ keyword: "", dept: "", currentPage: 1, pageSize: 20 });
const total = ref(0);

const shiftMap: Record<string, string> = {
  day: "白班",
  middle: "中班",
  night: "夜班"
};

const canManage = computed(() => hasPerm("att:employee:manage"));

async function fetchList() {
  loading.value = true;
  try {
    const { code, data } = await getEmployees({
      keyword: form.keyword || undefined,
      dept: form.dept || undefined,
      currentPage: form.currentPage,
      pageSize: form.pageSize
    });
    if (code === 0) {
      list.value = data.list ?? [];
      total.value = data.total ?? 0;
      if (data.depts?.length) deptOptions.value = data.depts;
    }
  } finally {
    loading.value = false;
  }
}

function onSearch() {
  form.currentPage = 1;
  fetchList();
}

function onReset() {
  form.keyword = "";
  form.dept = "";
  onSearch();
}

const dialogVisible = ref(false);
const saving = ref(false);
const editForm = reactive({
  id: 0,
  empCode: "",
  name: "",
  dept: "机加工一车间",
  post: "CNC 操作工",
  shiftKey: "day",
  cardNo: ""
});

function openCreate() {
  Object.assign(editForm, {
    id: 0,
    empCode: "",
    name: "",
    dept: "机加工一车间",
    post: "CNC 操作工",
    shiftKey: "day",
    cardNo: ""
  });
  dialogVisible.value = true;
}

function openEdit(row: any) {
  Object.assign(editForm, {
    id: row.id,
    empCode: row.empCode,
    name: row.name,
    dept: row.dept,
    post: row.post,
    shiftKey: row.shiftKey,
    cardNo: row.cardNo
  });
  dialogVisible.value = true;
}

async function submitForm() {
  if (!editForm.empCode || !editForm.name) {
    message("工号与姓名必填", { type: "warning" });
    return;
  }
  saving.value = true;
  try {
    const { code, message: msg } = await saveEmployee({ ...editForm });
    message(msg, { type: code === 0 ? "success" : "error" });
    if (code === 0) {
      dialogVisible.value = false;
      fetchList();
    }
  } finally {
    saving.value = false;
  }
}

async function handleToggle(row: any) {
  const action = row.status === "active" ? "标记离职" : "恢复在职";
  await ElMessageBox.confirm(
    row.status === "active"
      ? `标记离职后 ${row.name} 不再参与应到人数统计，也不再接收新打卡，确认吗？`
      : `确认把 ${row.name} 恢复为在职？`,
    action,
    { type: "warning" }
  );
  const { code, message: msg } = await toggleEmployee(row.empCode);
  message(msg, { type: code === 0 ? "success" : "error" });
  fetchList();
}

onMounted(fetchList);
</script>

<template>
  <div class="att-employee">
    <el-alert
      class="mb-3"
      type="warning"
      :closable="false"
      show-icon
      title="员工名册 ≠ 系统账号：这里的人只用于考勤与生产数据归属，一线员工不开放登录；需要登录的管理岗请在「系统管理 → 用户管理」里单独建账号并分配角色。"
    />

    <el-form
      :inline="true"
      :model="form"
      class="search-form bg-bg_color w-full pl-8 pt-3"
    >
      <el-form-item label="关键字：">
        <el-input
          v-model="form.keyword"
          placeholder="工号 / 姓名 / 卡号"
          clearable
          class="w-52!"
        />
      </el-form-item>
      <el-form-item label="部门：">
        <el-select
          v-model="form.dept"
          placeholder="全部"
          clearable
          class="w-40!"
        >
          <el-option v-for="d in deptOptions" :key="d" :label="d" :value="d" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :loading="loading" @click="onSearch"
          >搜索</el-button
        >
        <el-button :icon="useRenderIcon(Refresh)" @click="onReset"
          >重置</el-button
        >
        <el-button
          v-if="canManage"
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="openCreate"
        >
          新增员工
        </el-button>
      </el-form-item>
    </el-form>

    <el-card shadow="never">
      <el-table
        v-loading="loading"
        :data="list"
        row-key="id"
        table-layout="auto"
      >
        <el-table-column prop="empCode" label="工号" width="100" />
        <el-table-column prop="name" label="姓名" width="100" />
        <el-table-column prop="dept" label="部门" min-width="130" />
        <el-table-column prop="post" label="岗位" min-width="120" />
        <el-table-column label="班次" width="90">
          <template #default="{ row }">{{ shiftMap[row.shiftKey] }}</template>
        </el-table-column>
        <el-table-column prop="cardNo" label="卡号/指纹ID" width="130" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag
              size="small"
              :type="row.status === 'active' ? 'success' : 'info'"
            >
              {{ row.status === "active" ? "在职" : "离职" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="joinDate" label="入职日期" width="120" />
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="canManage"
              link
              type="primary"
              @click="openEdit(row)"
            >
              编辑
            </el-button>
            <el-button
              v-if="canManage"
              link
              :type="row.status === 'active' ? 'danger' : 'success'"
              @click="handleToggle(row)"
            >
              {{ row.status === "active" ? "标记离职" : "恢复在职" }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination
          v-model:current-page="form.currentPage"
          v-model:page-size="form.pageSize"
          :total="total"
          :page-sizes="[20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          background
          @current-change="fetchList"
          @size-change="onSearch"
        />
      </div>
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="editForm.id ? '编辑员工' : '新增员工'"
      width="560px"
      append-to-body
    >
      <el-form :model="editForm" label-width="100px">
        <el-form-item label="工号" required>
          <el-input
            v-model="editForm.empCode"
            :disabled="!!editForm.id"
            placeholder="例如 E1037"
          />
        </el-form-item>
        <el-form-item label="姓名" required>
          <el-input v-model="editForm.name" />
        </el-form-item>
        <el-form-item label="部门">
          <el-select
            v-model="editForm.dept"
            filterable
            allow-create
            class="w-full"
          >
            <el-option
              v-for="d in deptOptions"
              :key="d"
              :label="d"
              :value="d"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="岗位">
          <el-input v-model="editForm.post" />
        </el-form-item>
        <el-form-item label="班次">
          <el-select v-model="editForm.shiftKey" class="w-full">
            <el-option label="白班 08:00-17:00" value="day" />
            <el-option label="中班 16:00-24:00" value="middle" />
            <el-option label="夜班 00:00-08:00" value="night" />
          </el-select>
        </el-form-item>
        <el-form-item label="卡号">
          <el-input
            v-model="editForm.cardNo"
            placeholder="设备上报时的唯一标识"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm"
          >保存</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
.att-employee {
  :deep(.search-form) {
    border-bottom: 1px solid var(--el-border-color-light);
  }

  .pager {
    display: flex;
    justify-content: flex-end;
    margin-top: 12px;
  }
}
</style>
