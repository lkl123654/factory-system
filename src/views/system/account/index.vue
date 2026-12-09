<script setup lang="ts">
import { ref } from "vue";
import { useAccount } from "./utils/hook";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { PureTableBar } from "@/components/RePureTableBar";
import AccountForm from "./form/index.vue";
import type { SysUser } from "./utils/types";

import AddFill from "~icons/ri/add-circle-line";
import Search from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";
import EditPen from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";
import Key from "~icons/ep/key";
import SwitchButton from "~icons/ep/switch-button";

defineOptions({
  name: "SysAccount"
});

const tableRef = ref();

const {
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
} = useAccount(tableRef);

const dialogVisible = ref(false);
const currentRow = ref<SysUser | null>(null);

function handleAdd() {
  currentRow.value = null;
  dialogVisible.value = true;
}

function handleEdit(row: SysUser) {
  currentRow.value = row;
  dialogVisible.value = true;
}

function onSubmitted() {
  dialogVisible.value = false;
  onFetch();
}
</script>

<template>
  <div class="main-content">
    <el-form
      :inline="true"
      :model="form"
      class="search-form bg-bg_color w-full pl-8 pt-3"
    >
      <el-form-item label="关键字：" prop="keyword">
        <el-input
          v-model="form.keyword"
          placeholder="账号 / 姓名 / 手机号 / 部门"
          clearable
          class="w-64!"
          @keyup.enter="onSearch"
        />
      </el-form-item>
      <el-form-item label="角色：" prop="role">
        <el-select
          v-model="form.role"
          placeholder="全部"
          clearable
          class="w-40!"
        >
          <el-option
            v-for="item in roleOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="状态：" prop="enabled">
        <el-select
          v-model="form.enabled"
          placeholder="全部"
          clearable
          class="w-28!"
        >
          <el-option label="启用" value="true" />
          <el-option label="停用" value="false" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button
          type="primary"
          :icon="useRenderIcon(Search)"
          :loading="loading"
          @click="onSearch"
        >
          搜索
        </el-button>
        <el-button :icon="useRenderIcon(Refresh)" @click="onReset"
          >重置</el-button
        >
      </el-form-item>
    </el-form>

    <PureTableBar title="用户管理" :columns="columns" @refresh="onFetch">
      <template #buttons>
        <el-button
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="handleAdd"
        >
          新建账号
        </el-button>
      </template>
      <template v-slot="{ size, dynamicColumns }">
        <pure-table
          ref="tableRef"
          adaptive
          :adaptiveConfig="{ offsetBottom: 108 }"
          row-key="id"
          align-whole="center"
          table-layout="auto"
          :loading="loading"
          :size="size"
          :data="dataList"
          :columns="dynamicColumns"
          :pagination="{ ...pagination, size }"
          :header-cell-style="{
            background: 'var(--el-table-row-hover-bg-color)',
            color: 'var(--el-text-color-primary)'
          }"
          @page-size-change="handleSizeChange"
          @page-current-change="handleCurrentChange"
        >
          <template #operation="{ row }">
            <el-button
              class="reset-margin"
              link
              type="primary"
              :size="size"
              :icon="useRenderIcon(EditPen)"
              @click="handleEdit(row)"
            >
              编辑
            </el-button>
            <el-button
              v-if="row.username !== 'admin'"
              class="reset-margin"
              link
              :type="row.enabled ? 'warning' : 'success'"
              :size="size"
              :icon="useRenderIcon(SwitchButton)"
              @click="handleToggle(row)"
            >
              {{ row.enabled ? "停用" : "启用" }}
            </el-button>
            <el-button
              class="reset-margin"
              link
              type="info"
              :size="size"
              :icon="useRenderIcon(Key)"
              @click="handleResetPassword(row)"
            >
              重置密码
            </el-button>
            <el-button
              v-if="row.username !== 'admin'"
              class="reset-margin"
              link
              type="danger"
              :size="size"
              :icon="useRenderIcon(Delete)"
              @click="handleDelete(row)"
            >
              删除
            </el-button>
          </template>
        </pure-table>
      </template>
    </PureTableBar>

    <AccountForm
      v-model:visible="dialogVisible"
      :row="currentRow"
      :role-options="roleOptions"
      @submitted="onSubmitted"
    />
  </div>
</template>

<style scoped lang="scss">
:deep(.search-form) {
  border-bottom: 1px solid var(--el-border-color-light);
}
</style>
