<script setup lang="ts">
import { ref } from "vue";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { hasPerm } from "@/utils/perm";
import { useStock } from "./utils/hook";
import type { StockRow } from "./utils/types";

import Search from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";
import List from "~icons/ep/list";

defineOptions({
  name: "WMSStock"
});

const tableRef = ref();

const {
  form,
  loading,
  columns,
  dataList,
  stats,
  pagination,
  movesVisible,
  movesLoading,
  moves,
  currentRow,
  onSearch,
  onReset,
  onFetch,
  refresh,
  handleSizeChange,
  handleCurrentChange,
  openMoves
} = useStock(tableRef);

const warehouses = ["原材料库 A", "半成品库 B", "成品库 C", "刀具库 D"];

const docTypeLabel: Record<string, string> = {
  purchase: "采购入库",
  finished: "完工入库",
  outsource: "委外回厂",
  return: "退货",
  gain: "盘盈",
  issue: "生产领料",
  sale: "销售发货",
  scrap: "报废",
  transfer: "调拨"
};

function onMovesClose() {
  movesVisible.value = false;
}
</script>

<template>
  <div class="main-content">
    <el-row :gutter="12" class="mb-3">
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">库存行数</div>
          <div class="stat-value">
            {{ stats.kindCount }}<span class="stat-unit">行</span>
          </div>
          <div class="stat-tip">覆盖 {{ stats.warehouseCount }} 个仓库</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">在库总数量</div>
          <div class="stat-value">
            {{ stats.totalQty }}<span class="stat-unit">件/支/张</span>
          </div>
          <div class="stat-tip">入库加、出库减，实时变动</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">低于安全库存</div>
          <div class="stat-value">
            {{ stats.lowCount }}<span class="stat-unit">行</span>
          </div>
          <div class="stat-tip">点「只看缺料」快速筛选</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">本月出库笔数</div>
          <div class="stat-value">
            {{ stats.monthOut }}<span class="stat-unit">笔</span>
          </div>
          <div class="stat-tip">含领料、发货、报废、调拨</div>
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
          placeholder="物料编码 / 名称 / 批次 / 库位"
          clearable
          class="w-70!"
          @keyup.enter="onSearch"
        />
      </el-form-item>
      <el-form-item label="仓库：" prop="warehouse">
        <el-select
          v-model="form.warehouse"
          placeholder="全部"
          clearable
          class="w-32.5!"
        >
          <el-option v-for="w in warehouses" :key="w" :label="w" :value="w" />
        </el-select>
      </el-form-item>
      <el-form-item label="只看缺料：" prop="lowOnly">
        <el-switch v-model="form.lowOnly" @change="onSearch" />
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

    <PureTableBar title="库存台账" :columns="columns" @refresh="refresh">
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
              v-if="hasPerm('wms:stock:view')"
              class="reset-margin"
              link
              type="primary"
              :size="size"
              :icon="useRenderIcon(List)"
              @click="openMoves(row)"
            >
              流水
            </el-button>
          </template>
        </pure-table>
      </template>
    </PureTableBar>

    <el-dialog
      v-model="movesVisible"
      width="880px"
      append-to-body
      destroy-on-close
      @close="onMovesClose"
    >
      <template #header>
        <span class="text-base font-medium">
          {{ currentRow?.materialName }} 出入库流水
        </span>
      </template>
      <div class="mb-3 text-sm text-(--el-text-color-secondary)">
        批次 {{ currentRow?.batchNo }} · {{ currentRow?.warehouse }} · 当前在库
        <b class="text-(--el-text-color-primary)">
          {{ currentRow?.qty }} {{ currentRow?.unit }}
        </b>
      </div>
      <el-table
        v-loading="movesLoading"
        :data="moves"
        border
        size="small"
        max-height="420"
        table-layout="auto"
        empty-text="这个批次还没有出入库记录"
      >
        <el-table-column prop="time" label="时间" width="140" />
        <el-table-column label="方向" width="90" align="center">
          <template #default="{ row }">
            <el-tag
              size="small"
              :type="row.direction === 'in' ? 'success' : 'danger'"
            >
              {{ row.direction === "in" ? "入库" : "出库" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="单据" min-width="170">
          <template #default="{ row }">
            <div class="leading-5">
              <div>{{ row.docNo }}</div>
              <div class="text-xs text-(--el-text-color-secondary)">
                {{ docTypeLabel[row.docType] ?? row.docType }}
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="数量" width="110" align="right">
          <template #default="{ row }">
            <span
              :class="
                row.direction === 'in' ? 'text-green-600' : 'text-red-500'
              "
            >
              {{ row.direction === "in" ? "+" : "-" }}{{ row.qty }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="balance" label="结存" width="90" align="right" />
        <el-table-column prop="operator" label="操作人" width="100" />
      </el-table>
    </el-dialog>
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

.stat-tip {
  margin-top: 6px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
