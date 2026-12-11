<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useSalesOrder } from "./utils/hook";
import { hasPerm } from "@/utils/perm";
import { getSalesDetail, salesToWorkOrder } from "./utils/api";
import { message } from "@/utils/message";
import { PureTableBar } from "@/components/RePureTableBar";
import SalesForm from "./form/index.vue";
import AddFill from "~icons/ri/add-circle-line";
import SearchLine from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";
import View from "~icons/ep/view";
import EditPen from "~icons/ep/edit-pen";
import CircleCheck from "~icons/ep/circle-check";
import Link from "~icons/ep/link";
import CloseBold from "~icons/ep/close-bold";
import Delete from "~icons/ep/delete";

defineOptions({ name: "MESSalesOrder" });

const router = useRouter();
const {
  loading,
  dataList,
  stats,
  form,
  pagination,
  columns,
  refresh,
  onSearch,
  onReset,
  handleSizeChange,
  handleCurrentChange,
  handleConfirm,
  handleVoid,
  handleDelete
} = useSalesOrder();

const formVisible = ref(false);
const editingRow = ref<any>(null);

function openCreate() {
  editingRow.value = null;
  formVisible.value = true;
}

function openEdit(row: any) {
  editingRow.value = row;
  formVisible.value = true;
}

function afterSubmit() {
  refresh();
}

function goDetail(row: any) {
  router.push(`/mes/sales/detail/${row.id}`);
}

/** 转工单：按明细逐条转，转到哪一条由用户点的那一行决定（这里默认第一条未转的） */
async function handleToWorkOrder(row: any) {
  const { data } = await getSalesDetail(row.id);
  const index = (data.items || []).findIndex(item => !item.workOrderNo);
  if (index < 0) {
    message("这张订单的明细都已经转过工单了", { type: "warning" });
    return;
  }
  const item = data.items[index];
  const {
    code,
    message: msg,
    data: result
  } = await salesToWorkOrder(row.id, index);
  message(msg, { type: code === 0 ? "success" : "error" });
  if (code === 0 && result?.workOrderNo) {
    refresh();
  }
}

function amountText(value: number) {
  return Number(value || 0).toLocaleString("zh-CN");
}
</script>

<template>
  <div class="main-content">
    <el-row :gutter="12" class="mb-3">
      <el-col :span="5">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">销售订单</div>
          <div class="stat-value">
            {{ stats.total }}<span class="stat-unit">张</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">待转工单</div>
          <div class="stat-value">
            {{ stats.pending }}<span class="stat-unit">张</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">已排产 / 生产中</div>
          <div class="stat-value">
            {{ stats.scheduled }}<span class="stat-unit">张</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">订单金额</div>
          <div class="stat-value">
            {{ amountText(stats.amount) }}<span class="stat-unit">元</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="4">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">交期已过未完结</div>
          <div
            class="stat-value"
            :class="stats.overdue ? 'text-[#f56c6c]' : ''"
          >
            {{ stats.overdue }}<span class="stat-unit">张</span>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-form
      :inline="true"
      :model="form"
      class="search-form bg-bg_color w-full pl-8 pt-3"
    >
      <el-form-item label="关键字：">
        <el-input
          v-model="form.keyword"
          placeholder="订单号 / 客户 / 产品 / 图号"
          clearable
          class="w-72!"
        />
      </el-form-item>
      <el-form-item label="状态：">
        <el-select
          v-model="form.status"
          placeholder="全部"
          clearable
          class="w-32!"
        >
          <el-option label="草稿" value="draft" />
          <el-option label="已确认" value="confirmed" />
          <el-option label="已排产" value="scheduled" />
          <el-option label="生产中" value="producing" />
          <el-option label="已完结" value="done" />
          <el-option label="已作废" value="void" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :icon="SearchLine" @click="onSearch">
          搜索
        </el-button>
        <el-button :icon="Refresh" @click="onReset">重置</el-button>
      </el-form-item>
    </el-form>

    <PureTableBar title="销售订单" :columns="columns" @refresh="refresh">
      <template #buttons>
        <el-button
          v-if="hasPerm('mes:sales:create')"
          type="primary"
          :icon="AddFill"
          @click="openCreate"
        >
          新建订单
        </el-button>
      </template>
      <template v-slot="{ size, dynamicColumns }">
        <pure-table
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
              :icon="View"
              @click="goDetail(row)"
            >
              详情
            </el-button>
            <el-button
              v-if="hasPerm('mes:sales:edit') && row.status === 'draft'"
              class="reset-margin"
              link
              type="primary"
              :size="size"
              :icon="EditPen"
              @click="openEdit(row)"
            >
              编辑
            </el-button>
            <el-button
              v-if="hasPerm('mes:sales:confirm') && row.status === 'draft'"
              class="reset-margin"
              link
              type="warning"
              :size="size"
              :icon="CircleCheck"
              @click="handleConfirm(row)"
            >
              确认
            </el-button>
            <el-button
              v-if="
                hasPerm('mes:sales:to-workorder') &&
                ['confirmed', 'scheduled', 'producing'].includes(row.status) &&
                (row.workOrderCount || 0) < (row.items?.length || 0)
              "
              class="reset-margin"
              link
              type="success"
              :size="size"
              :icon="Link"
              @click="handleToWorkOrder(row)"
            >
              转工单
            </el-button>
            <el-button
              v-if="
                hasPerm('mes:sales:void') &&
                !['draft', 'void', 'done'].includes(row.status) &&
                !(row.workOrderCount > 0)
              "
              class="reset-margin"
              link
              type="info"
              :size="size"
              :icon="CloseBold"
              @click="handleVoid(row)"
            >
              作废
            </el-button>
            <el-button
              v-if="hasPerm('mes:sales:delete') && row.status === 'draft'"
              class="reset-margin"
              link
              type="danger"
              :size="size"
              :icon="Delete"
              @click="handleDelete(row)"
            >
              删除
            </el-button>
          </template>
        </pure-table>
      </template>
    </PureTableBar>

    <SalesForm
      v-model:visible="formVisible"
      :row="editingRow"
      @submitted="afterSubmit"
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
