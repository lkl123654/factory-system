<script setup lang="ts">
import { ref } from "vue";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { useReport } from "./utils/hook";
import { hasPerm } from "@/utils/perm";
import type { ReportRow } from "./utils/types";
import ReportForm from "./form/index.vue";

import AddFill from "~icons/ri/add-circle-line";
import Search from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";
import EditPen from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";

defineOptions({
  name: "MESReport"
});

const tableRef = ref();

const {
  form,
  loading,
  columns,
  dataList,
  stats,
  pagination,
  onSearch,
  onReset,
  refresh,
  handleSizeChange,
  handleCurrentChange,
  handleDelete
} = useReport(tableRef);

const dialogVisible = ref(false);
const currentRow = ref<ReportRow | null>(null);

const machineOptions = [
  "CNC-01",
  "CNC-02",
  "CNC-03",
  "CNC-04",
  "TURN-01",
  "TURN-02",
  "MC-05",
  "手工"
];

function handleAdd() {
  currentRow.value = null;
  dialogVisible.value = true;
}

function handleEdit(row: ReportRow) {
  currentRow.value = row;
  dialogVisible.value = true;
}

function onSubmitted() {
  dialogVisible.value = false;
  refresh();
}
</script>

<template>
  <div class="main-content">
    <el-row :gutter="12" class="mb-3">
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">报工记录</div>
          <div class="stat-value">
            {{ stats.total }}<span class="stat-unit">条</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">合格 / 不良</div>
          <div class="stat-value">
            {{ stats.okQty
            }}<span class="stat-unit">/ {{ stats.ngQty }} 件</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">综合良率</div>
          <div class="stat-value">
            {{ stats.rate }}<span class="stat-unit">%</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">运行工时 / 停机</div>
          <div class="stat-value">
            {{ stats.runHours
            }}<span class="stat-unit">h / {{ stats.stopMinutes }} 分</span>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-form
      :inline="true"
      :model="form"
      class="search-form bg-bg_color w-full pl-8 pt-3"
    >
      <el-form-item label="关键字：" prop="keyword">
        <el-input
          v-model="form.keyword"
          placeholder="报工单号 / 工单号 / 产品 / 机台 / 报工人"
          clearable
          class="w-80!"
          @keyup.enter="onSearch"
        />
      </el-form-item>
      <el-form-item label="班次：" prop="shift">
        <el-select
          v-model="form.shift"
          placeholder="全部"
          clearable
          class="w-28!"
        >
          <el-option label="白班" value="day" />
          <el-option label="中班" value="middle" />
          <el-option label="夜班" value="night" />
        </el-select>
      </el-form-item>
      <el-form-item label="机台：" prop="machine">
        <el-select
          v-model="form.machine"
          placeholder="全部"
          clearable
          class="w-32.5!"
        >
          <el-option
            v-for="m in machineOptions"
            :key="m"
            :label="m"
            :value="m"
          />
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

    <PureTableBar title="车间报工" :columns="columns" @refresh="refresh">
      <template #buttons>
        <el-button
          v-if="hasPerm('mes:report:create')"
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="handleAdd"
        >
          报工登记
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
              v-if="hasPerm('mes:report:create')"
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
              v-if="hasPerm('mes:report:delete')"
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

    <ReportForm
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

.stat-card {
  :deep(.el-card__body) {
    padding: 12px 16px;
  }
}

.stat-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.stat-value {
  margin-top: 4px;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.2;
}

.stat-unit {
  margin-left: 4px;
  font-size: 12px;
  font-weight: 400;
  color: var(--el-text-color-secondary);
}
</style>
