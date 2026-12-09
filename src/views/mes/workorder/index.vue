<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { useWorkOrder } from "./utils/hook";
import { hasPerm } from "@/utils/perm";
import type { WorkOrder } from "./utils/types";
import WorkOrderForm from "./form/index.vue";

import AddFill from "~icons/ri/add-circle-line";
import Search from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";
import View from "~icons/ep/view";
import EditPen from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";

defineOptions({
  name: "MESWorkOrder"
});

const router = useRouter();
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
} = useWorkOrder(tableRef);

const dialogVisible = ref(false);
const currentRow = ref<WorkOrder | null>(null);

/** 已完工/已入库/已关闭的工单只读，后端口径一致 */
function canEdit(row: WorkOrder) {
  return !["finished", "stocked", "closed"].includes(row.status);
}

function handleAdd() {
  currentRow.value = null;
  dialogVisible.value = true;
}

function handleEdit(row: WorkOrder) {
  currentRow.value = row;
  dialogVisible.value = true;
}

function handleView(row: WorkOrder) {
  router.push(`/mes/workorder/detail/${row.id}`);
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
          placeholder="工单号 / 客户订单号 / 客户 / 产品"
          clearable
          class="w-65!"
          @keyup.enter="onSearch"
        />
      </el-form-item>
      <el-form-item label="状态：" prop="status">
        <el-select
          v-model="form.status"
          placeholder="全部"
          clearable
          class="w-35!"
        >
          <el-option label="草稿" value="draft" />
          <el-option label="已下达" value="issued" />
          <el-option label="已派工" value="dispatched" />
          <el-option label="生产中" value="producing" />
          <el-option label="已完工" value="finished" />
          <el-option label="已入库" value="stocked" />
          <el-option label="已关闭" value="closed" />
        </el-select>
      </el-form-item>
      <el-form-item label="优先级：" prop="priority">
        <el-select
          v-model="form.priority"
          placeholder="全部"
          clearable
          class="w-30!"
        >
          <el-option label="紧急" value="high" />
          <el-option label="普通" value="normal" />
          <el-option label="低" value="low" />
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

    <PureTableBar title="生产工单" :columns="columns" @refresh="onFetch">
      <template #buttons>
        <el-button
          v-if="hasPerm('mes:workorder:create')"
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="handleAdd"
        >
          新建工单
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
              :icon="useRenderIcon(View)"
              @click="handleView(row)"
            >
              详情
            </el-button>
            <el-button
              v-if="hasPerm('mes:workorder:edit') && canEdit(row)"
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
              v-if="hasPerm('mes:workorder:delete') && row.status === 'draft'"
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

    <WorkOrderForm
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
