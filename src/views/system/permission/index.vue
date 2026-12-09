<script setup lang="ts">
import { ref } from "vue";
import { usePermission } from "./utils/hook";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { PureTableBar } from "@/components/RePureTableBar";
import RoleForm from "./form/index.vue";
import type { SysRole } from "./utils/types";

import AddFill from "~icons/ri/add-circle-line";
import Search from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";
import EditPen from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";

defineOptions({
  name: "SysPermission"
});

const tableRef = ref();

const {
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
} = usePermission(tableRef);

const dialogVisible = ref(false);
const currentRow = ref<SysRole | null>(null);

function handleAdd() {
  currentRow.value = null;
  dialogVisible.value = true;
}

function handleEdit(row: SysRole) {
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
          placeholder="角色名称 / 角色标识"
          clearable
          class="w-64!"
          @keyup.enter="onSearch"
        />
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

    <PureTableBar title="角色权限" :columns="columns" @refresh="onFetch">
      <template #buttons>
        <el-button
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="handleAdd"
        >
          新建角色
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
              v-if="!row.builtin"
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

    <RoleForm
      v-model:visible="dialogVisible"
      :row="currentRow"
      @submitted="onSubmitted"
    />
  </div>
</template>

<style scoped lang="scss">
:deep(.search-form) {
  border-bottom: 1px solid var(--el-border-color-light);
}
</style>
