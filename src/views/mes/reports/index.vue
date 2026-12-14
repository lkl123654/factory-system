<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { message } from "@/utils/message";
import { hasPerm } from "@/utils/perm";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { getProductionReport } from "./utils/api";
import { exportProductionReport } from "./utils/export";
import type { ProductionReport } from "./utils/types";

import Search from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";
import Download from "~icons/ri/download-2-line";

defineOptions({
  name: "MESReports"
});

const loading = ref(false);
const exporting = ref(false);
const form = ref({
  month: "",
  machine: ""
});
const report = ref<ProductionReport | null>(null);

const machineOptions = computed(() => report.value?.machineOptions || []);
const kpi = computed(
  () =>
    report.value?.kpi || {
      reports: 0,
      okQty: 0,
      ngQty: 0,
      rate: 0,
      runHours: 0,
      stopMinutes: 0,
      stdHours: 0,
      availability: 0,
      performance: 0,
      quality: 0,
      oee: 0
    }
);

const empty = computed(() => !loading.value && kpi.value.reports === 0);

const trendMax = computed(() => {
  const list = report.value?.trend || [];
  return Math.max(1, ...list.map(item => item.okQty + item.ngQty));
});

const defectMax = computed(() => {
  const list = report.value?.defects || [];
  return Math.max(1, ...list.map(item => item.value));
});

const stopMax = computed(() => {
  const list = report.value?.stops || [];
  return Math.max(1, ...list.map(item => item.value));
});

const machineMax = computed(() => {
  const list = report.value?.machines || [];
  return Math.max(1, ...list.map(item => item.oee));
});

function percentOfOee(value: number) {
  return Math.min(100, Math.max(0, Number(value) || 0));
}

function oeeTagType(value: number) {
  if (value >= 80) return "success";
  if (value >= 60) return "warning";
  return "danger";
}

function rateColor(value: number) {
  if (value >= 98) return "text-[#67c23a]";
  if (value >= 95) return "text-[#e6a23c]";
  return "text-[#f56c6c]";
}

async function load() {
  loading.value = true;
  try {
    const {
      code,
      message: msg,
      data
    } = await getProductionReport({
      month: form.value.month,
      machine: form.value.machine
    });
    if (code === 0) {
      report.value = data;
      if (!form.value.month) form.value.month = data.month;
    } else {
      message(msg || "报表加载失败", { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}

function onSearch() {
  load();
}

function onReset() {
  form.value = { month: "", machine: "" };
  load();
}

async function handleExport() {
  if (!report.value || kpi.value.reports === 0) {
    message("这个月没有数据，导不出东西来", { type: "warning" });
    return;
  }
  exporting.value = true;
  try {
    exportProductionReport(report.value);
    message("已导出 Excel，文件在浏览器下载目录里", { type: "success" });
  } catch (error) {
    message(
      `导出失败：${error instanceof Error ? error.message : String(error)}`,
      { type: "error" }
    );
  } finally {
    exporting.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div v-loading="loading" class="main-content">
    <el-form
      :inline="true"
      :model="form"
      class="search-form bg-bg_color w-full pl-8 pt-3"
    >
      <el-form-item label="月份">
        <el-date-picker
          v-model="form.month"
          type="month"
          placeholder="选择月份"
          value-format="YYYY-MM"
          :clearable="false"
          class="w-36!"
          @change="onSearch"
        />
      </el-form-item>
      <el-form-item label="机台">
        <el-select
          v-model="form.machine"
          placeholder="全部机台"
          clearable
          class="w-32.5!"
          @change="onSearch"
        >
          <el-option
            v-for="item in machineOptions"
            :key="item"
            :label="item"
            :value="item"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button
          type="primary"
          :icon="useRenderIcon(Search)"
          @click="onSearch"
        >
          查询
        </el-button>
        <el-button :icon="useRenderIcon(Refresh)" @click="onReset">
          重置
        </el-button>
      </el-form-item>
      <el-form-item class="float-right!">
        <el-button
          v-if="hasPerm('report:production:export')"
          type="success"
          :loading="exporting"
          :icon="useRenderIcon(Download)"
          @click="handleExport"
        >
          导出 Excel
        </el-button>
      </el-form-item>
    </el-form>

    <div class="mt-3">
      <el-row :gutter="12" class="mb-3">
        <el-col :span="4">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">报工记录</div>
            <div class="stat-value">
              {{ kpi.reports }}<span class="stat-unit">条</span>
            </div>
          </el-card>
        </el-col>
        <el-col :span="4">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">合格 / 不良</div>
            <div class="stat-value">
              {{ kpi.okQty }}<span class="stat-unit">/ {{ kpi.ngQty }} 件</span>
            </div>
          </el-card>
        </el-col>
        <el-col :span="4">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">良率</div>
            <div class="stat-value" :class="rateColor(kpi.rate)">
              {{ kpi.rate }}<span class="stat-unit">%</span>
            </div>
          </el-card>
        </el-col>
        <el-col :span="4">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">时间稼动率</div>
            <div class="stat-value">
              {{ kpi.availability }}<span class="stat-unit">%</span>
            </div>
            <div class="stat-note">
              运行 {{ kpi.runHours }}h · 停机 {{ kpi.stopMinutes }} 分
            </div>
          </el-card>
        </el-col>
        <el-col :span="4">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">性能稼动率</div>
            <div class="stat-value">
              {{ kpi.performance }}<span class="stat-unit">%</span>
            </div>
            <div class="stat-note">标准工时 {{ kpi.stdHours }} h</div>
          </el-card>
        </el-col>
        <el-col :span="4">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">OEE</div>
            <div class="stat-value" :class="rateColor(kpi.oee)">
              {{ kpi.oee }}<span class="stat-unit">%</span>
            </div>
            <div class="stat-note">时间 × 性能 × 质量</div>
          </el-card>
        </el-col>
      </el-row>

      <el-empty
        v-if="empty"
        :description="`${report?.month || form.month || '这个月'} 没有报工记录，先去车间报工登记几条`"
      />

      <template v-else>
        <el-row :gutter="12" class="mb-3">
          <el-col :span="16">
            <el-card shadow="never">
              <template #header>
                <div class="card-head">
                  <span>按日产量与 OEE</span>
                  <span class="card-note">
                    柱高 = 合格 + 不良，红段 = 不良
                  </span>
                </div>
              </template>
              <div class="trend">
                <div
                  v-for="item in report?.trend || []"
                  :key="item.date"
                  class="trend-col"
                  :title="`${item.date}｜合格 ${item.okQty} / 不良 ${item.ngQty}｜良率 ${item.rate}%｜OEE ${item.oee}%`"
                >
                  <div class="trend-bar-wrap">
                    <div
                      class="trend-bar ng"
                      :style="{
                        height: `${(item.ngQty / trendMax) * 100}%`
                      }"
                    />
                    <div
                      class="trend-bar ok"
                      :style="{
                        height: `${(item.okQty / trendMax) * 100}%`
                      }"
                    />
                  </div>
                  <div class="trend-label">{{ item.label }}</div>
                  <div class="trend-oee">{{ item.oee }}%</div>
                </div>
              </div>
            </el-card>
          </el-col>
          <el-col :span="8">
            <el-card shadow="never" class="mb-3">
              <template #header>
                <div class="card-head">
                  <span>不良 TOP</span>
                  <span class="card-note">按不良数量</span>
                </div>
              </template>
              <ul class="rank-list">
                <li v-for="item in report?.defects || []" :key="item.name">
                  <span class="rank-name">{{ item.name }}</span>
                  <div class="rank-track">
                    <div
                      class="rank-fill red"
                      :style="{
                        width: `${(item.value / defectMax) * 100}%`
                      }"
                    />
                  </div>
                  <span class="rank-value">{{ item.value }}</span>
                </li>
                <li v-if="!(report?.defects || []).length" class="empty-row">
                  本月没有不良记录
                </li>
              </ul>
            </el-card>
            <el-card shadow="never">
              <template #header>
                <div class="card-head">
                  <span>停机 TOP</span>
                  <span class="card-note">按停机分钟</span>
                </div>
              </template>
              <ul class="rank-list">
                <li v-for="item in report?.stops || []" :key="item.name">
                  <span class="rank-name">{{ item.name }}</span>
                  <div class="rank-track">
                    <div
                      class="rank-fill amber"
                      :style="{
                        width: `${(item.value / stopMax) * 100}%`
                      }"
                    />
                  </div>
                  <span class="rank-value">{{ item.value }}′</span>
                </li>
                <li v-if="!(report?.stops || []).length" class="empty-row">
                  本月没有停机记录
                </li>
              </ul>
            </el-card>
          </el-col>
        </el-row>

        <el-card shadow="never" class="mb-3">
          <template #header>
            <div class="card-head">
              <span>按机台</span>
              <span class="card-note">OEE 高的排前面</span>
            </div>
          </template>
          <el-table :data="report?.machines || []" table-layout="auto" border>
            <el-table-column prop="machine" label="机台" min-width="100" />
            <el-table-column
              prop="reports"
              label="报工"
              width="80"
              align="center"
            />
            <el-table-column
              prop="okQty"
              label="合格"
              width="90"
              align="center"
            />
            <el-table-column
              prop="ngQty"
              label="不良"
              width="90"
              align="center"
            />
            <el-table-column label="良率" width="90" align="center">
              <template #default="{ row }">
                <span :class="rateColor(row.rate)">{{ row.rate }}%</span>
              </template>
            </el-table-column>
            <el-table-column
              prop="runHours"
              label="运行(h)"
              width="95"
              align="center"
            />
            <el-table-column
              prop="stopMinutes"
              label="停机(分)"
              width="95"
              align="center"
            />
            <el-table-column
              prop="availability"
              label="时间稼动"
              width="95"
              align="center"
            >
              <template #default="{ row }">{{ row.availability }}%</template>
            </el-table-column>
            <el-table-column
              prop="performance"
              label="性能稼动"
              width="95"
              align="center"
            >
              <template #default="{ row }">{{ row.performance }}%</template>
            </el-table-column>
            <el-table-column label="OEE" min-width="180">
              <template #default="{ row }">
                <div class="oee-cell">
                  <el-progress
                    :percentage="percentOfOee(row.oee)"
                    :show-text="false"
                    :stroke-width="8"
                    :color="
                      row.oee >= 80
                        ? '#67c23a'
                        : row.oee >= 60
                          ? '#e6a23c'
                          : '#f56c6c'
                    "
                  />
                  <span class="oee-text">{{ row.oee }}%</span>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </el-card>

        <el-card shadow="never" class="mb-3">
          <template #header>
            <div class="card-head">
              <span>按工序</span>
              <span class="card-note">看哪道工序在拖良率</span>
            </div>
          </template>
          <el-table :data="report?.processes || []" table-layout="auto" border>
            <el-table-column prop="processName" label="工序" min-width="120" />
            <el-table-column
              prop="reports"
              label="报工"
              width="80"
              align="center"
            />
            <el-table-column
              prop="okQty"
              label="合格"
              width="90"
              align="center"
            />
            <el-table-column
              prop="ngQty"
              label="不良"
              width="90"
              align="center"
            />
            <el-table-column label="良率" width="90" align="center">
              <template #default="{ row }">
                <span :class="rateColor(row.rate)">{{ row.rate }}%</span>
              </template>
            </el-table-column>
            <el-table-column
              prop="runHours"
              label="运行(h)"
              width="95"
              align="center"
            />
            <el-table-column
              prop="stopMinutes"
              label="停机(分)"
              width="95"
              align="center"
            />
            <el-table-column label="OEE" min-width="180">
              <template #default="{ row }">
                <div class="oee-cell">
                  <el-progress
                    :percentage="percentOfOee(row.oee)"
                    :show-text="false"
                    :stroke-width="8"
                    :color="
                      row.oee >= 80
                        ? '#67c23a'
                        : row.oee >= 60
                          ? '#e6a23c'
                          : '#f56c6c'
                    "
                  />
                  <span class="oee-text">{{ row.oee }}%</span>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </el-card>

        <el-alert type="info" :closable="false" show-icon class="mb-3">
          <template #title>
            <div class="alert-text">
              <el-tag
                v-for="tag in [
                  'OEE = 时间稼动率 × 性能稼动率 × 质量指数',
                  '时间稼动率 = 运行工时 ÷（运行工时 + 停机分钟 ÷ 60）',
                  '性能稼动率 = 标准工时 ÷ 运行工时（工单对不上时按单件 0.035h 估算）',
                  '质量指数 = 合格 ÷（合格 + 不良）'
                ]"
                :key="tag"
                size="small"
                class="mr-2"
                type="info"
              >
                {{ tag }}
              </el-tag>
            </div>
          </template>
        </el-alert>

        <div class="text-xs text-(--el-text-color-secondary) mb-3">
          数据来源：报工记录（工单 / 工序 / 机台 / 合格 / 不良 / 运行工时 /
          停机）， 报工页登记一条，这里立刻跟着变。生成时间：{{
            report?.generatedAt
          }}
        </div>
      </template>
    </div>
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

.stat-note {
  margin-top: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 600;
}

.card-note {
  font-size: 12px;
  font-weight: 400;
  color: var(--el-text-color-secondary);
}

.trend {
  display: flex;
  gap: 10px;
  align-items: flex-end;
  height: 200px;
  padding: 4px 0;
}

.trend-col {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  height: 100%;
}

.trend-bar-wrap {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column-reverse;
  align-items: center;
  justify-content: flex-start;
  width: 100%;
  min-height: 0;
}

.trend-bar {
  width: 60%;
  max-width: 28px;
  border-radius: 2px 2px 0 0;
}

.trend-bar.ok {
  background: linear-gradient(180deg, #409eff, #79bbff);
}

.trend-bar.ng {
  background: #f56c6c;
}

.trend-label {
  margin-top: 6px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.trend-oee {
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

.rank-list {
  padding: 0;
  margin: 0;
  list-style: none;
}

.rank-list li {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 6px 0;
  font-size: 13px;
}

.rank-name {
  width: 88px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-track {
  flex: 1 1 auto;
  height: 8px;
  overflow: hidden;
  background: var(--el-fill-color);
  border-radius: 4px;
}

.rank-fill {
  height: 100%;
  border-radius: 4px;
}

.rank-fill.red {
  background: #f56c6c;
}

.rank-fill.amber {
  background: #e6a23c;
}

.rank-value {
  width: 44px;
  color: var(--el-text-color-secondary);
  text-align: right;
}

.empty-row {
  justify-content: center;
  color: var(--el-text-color-secondary);
}

.oee-cell {
  display: flex;
  gap: 8px;
  align-items: center;
}

.oee-cell :deep(.el-progress) {
  flex: 1 1 auto;
}

.oee-text {
  width: 52px;
  font-size: 12px;
  text-align: right;
}

.alert-text {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  line-height: 1.8;
}
</style>
