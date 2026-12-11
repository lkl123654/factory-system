<script setup lang="ts">
import { ref } from "vue";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import Search from "~icons/ri/search-line";
import AddFill from "~icons/ri/add-circle-line";
import Refresh from "~icons/ep/refresh";
import View from "~icons/ep/view";
import EditPen from "~icons/ep/edit-pen";
import Select from "~icons/ep/select";
import Download from "~icons/ep/download";
import Delete from "~icons/ep/delete";
import PickingForm from "./form/index.vue";
import { usePicking } from "./utils/hook";
import { workshopOptions } from "./utils/types";

defineOptions({
  name: "MESPicking"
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
  handleSubmitDoc,
  handleIssue,
  handleDelete,
  handleSizeChange,
  handleCurrentChange,
  canCreate,
  canSubmit,
  canIssue,
  canDelete
} = usePicking(tableRef);

const formVisible = ref(false);
const formReadonly = ref(false);
const editingRow = ref<any>(null);

function openCreate() {
  editingRow.value = null;
  formReadonly.value = false;
  formVisible.value = true;
}

function openRow(row: any, readonly = false) {
  editingRow.value = row;
  formReadonly.value = readonly;
  formVisible.value = true;
}

function afterSubmit() {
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
      <el-form-item label="关键字：">
        <el-input
          v-model="form.keyword"
          placeholder="领料单号 / 工单号 / 物料 / 领料人"
          clearable
          class="w-70!"
        />
      </el-form-item>
      <el-form-item label="车间：">
        <el-select
          v-model="form.workshop"
          placeholder="全部"
          clearable
          class="w-32.5!"
        >
          <el-option
            v-for="item in workshopOptions"
            :key="item"
            :label="item"
            :value="item"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="状态：">
        <el-select
          v-model="form.status"
          placeholder="全部"
          clearable
          class="w-30!"
        >
          <el-option label="草稿" value="draft" />
          <el-option label="待发料" value="pending" />
          <el-option label="已发料" value="issued" />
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
        <el-button :icon="useRenderIcon(Refresh)" @click="onReset">
          重置
        </el-button>
      </el-form-item>
    </el-form>

    <PureTableBar title="车间领料" :columns="columns" @refresh="onFetch">
      <template #buttons>
        <el-button
          v-if="canCreate"
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="openCreate"
        >
          新建领料单
        </el-button>
      </template>
      <template v-slot="{ size, dynamicColumns }">
        <pure-table
          ref="tableRef"
          row-key="id"
          adaptive
          :adaptiveConfig="{ offsetBottom: 108 }"
          align-whole="center"
          table-layout="auto"
          :loading="loading"
          :size="size"
          :data="dataList"
          :columns="dynamicColumns"
          :pagination="{ ...pagination, size }"
          :header-cell-style="{
            background: 'var(--el-fill-color-light)',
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
              @click="openRow(row, true)"
            >
              详情
            </el-button>
            <el-button
              v-if="canCreate && row.status === 'draft'"
              class="reset-margin"
              link
              type="primary"
              :size="size"
              :icon="useRenderIcon(EditPen)"
              @click="openRow(row, false)"
            >
              编辑
            </el-button>
            <el-button
              v-if="canSubmit && row.status === 'draft'"
              class="reset-margin"
              link
              type="warning"
              :size="size"
              :icon="useRenderIcon(Select)"
              @click="handleSubmitDoc(row)"
            >
              提交
            </el-button>
            <el-button
              v-if="canIssue && row.status === 'pending'"
              class="reset-margin"
              link
              type="success"
              :size="size"
              :icon="useRenderIcon(Download)"
              @click="handleIssue(row)"
            >
              发料
            </el-button>
            <el-button
              v-if="canDelete && row.status === 'draft'"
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

    <PickingForm
      v-model:visible="formVisible"
      :row="editingRow"
      :readonly="formReadonly"
      @submitted="afterSubmit"
    />

    <el-alert
      class="mt-3"
      type="info"
      :closable="false"
      show-icon
      title="领料单必须挂工单号：料领出去要能算到这个产品上，没有工单号的领料在成本与追溯上都是断的。"
      description="发料才扣库存：草稿→提交（校验库存与批次）→仓库发料（写台账流水，docType = 生产领料），库存不足整单不发。"
    />
  </div>
</template>

<style scoped lang="scss">
:deep(.search-form) {
  border-bottom: 1px solid var(--el-border-color-light);
}
</style>
