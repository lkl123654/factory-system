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
import Delete from "~icons/ep/delete";
import ShiftForm from "./form/index.vue";
import { useShift, statusMap, shiftMap } from "./utils/hook";
import { shiftOptions } from "./utils/types";

defineOptions({
  name: "MESShift"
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
  handleDelete,
  handleSizeChange,
  handleCurrentChange,
  canCreate,
  canSubmit,
  canDelete
} = useShift(tableRef);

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
          placeholder="交接单号 / 车间 / 交班人 / 工单号"
          clearable
          class="w-65!"
        />
      </el-form-item>
      <el-form-item label="班次：">
        <el-select
          v-model="form.shiftKey"
          placeholder="全部"
          clearable
          class="w-30!"
        >
          <el-option
            v-for="item in shiftOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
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
          <el-option label="已交班" value="submitted" />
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

    <PureTableBar title="交接班记录" :columns="columns" @refresh="onFetch">
      <template #buttons>
        <el-button
          v-if="canCreate"
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="openCreate"
        >
          新建交接单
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
              type="success"
              :size="size"
              :icon="useRenderIcon(Select)"
              @click="handleSubmitDoc(row)"
            >
              交班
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

    <ShiftForm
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
      title="交接单是工序交接的凭证：产量、机上工单、设备异常、待办四项都写清楚，下一班不用再挨个问人。"
      :description="`班次判定：${shiftMap.day.text} 08:00-17:00 · ${shiftMap.middle.text} 16:00-24:00 · ${shiftMap.night.text} 00:00-08:00；状态「${statusMap.draft.text}」可以改，「${statusMap.submitted.text}」是生产记录不可改不可删。`"
    />
  </div>
</template>

<style scoped lang="scss">
:deep(.search-form) {
  border-bottom: 1px solid var(--el-border-color-light);
}
</style>
