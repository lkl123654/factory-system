<script setup lang="ts">
import { computed, ref } from "vue";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { message } from "@/utils/message";
import SearchLine from "~icons/ri/search-line";
import { queryTrace } from "./utils/api";
import type { TraceResult } from "./utils/types";

defineOptions({ name: "QMSTrace" });

const keyword = ref("");
const loading = ref(false);
const result = ref<TraceResult | null>(null);
const activeTab = ref("timeline");

const examples = [
  "B20261201-01",
  "M-AL-6061-20",
  "IN202612011",
  "DP2026120101"
];

const timelineColorMap: Record<string, string> = {
  入库: "#67c23a",
  出库: "#409eff",
  检验: "#e6a23c",
  不良: "#f56c6c"
};

const summary = computed(() => result.value?.summary);

function typeColor(type: string) {
  return timelineColorMap[type] || "#909399";
}

async function onSearch() {
  const key = keyword.value.trim();
  if (!key) {
    message("请输入批次号、物料编码或单据号", { type: "warning" });
    return;
  }
  loading.value = true;
  try {
    const { code, message: msg, data } = await queryTrace(key);
    if (code !== 0) {
      result.value = null;
      message(msg || "没有查到相关记录", { type: "error" });
      return;
    }
    result.value = data;
    activeTab.value = "timeline";
  } finally {
    loading.value = false;
  }
}

function fillExample(item: string) {
  keyword.value = item;
  onSearch();
}

function reset() {
  keyword.value = "";
  result.value = null;
}
</script>

<template>
  <div class="main">
    <el-form
      :inline="true"
      :model="{ keyword }"
      class="search-form bg-bg_color w-full pl-8 pt-3"
    >
      <el-form-item label="追溯关键字：">
        <el-input
          v-model="keyword"
          placeholder="批次号 / 物料编码 / 入库单号 / 出库单号 / 检验单号 / 不良单号"
          clearable
          class="w-120!"
          @keyup.enter="onSearch"
        />
      </el-form-item>
      <el-form-item>
        <el-button
          type="primary"
          :icon="useRenderIcon(SearchLine)"
          :loading="loading"
          @click="onSearch"
        >
          查询
        </el-button>
        <el-button :icon="useRenderIcon('ri:refresh-line')" @click="reset">
          重置
        </el-button>
      </el-form-item>
      <el-form-item label="试试：">
        <el-button
          v-for="item in examples"
          :key="item"
          link
          type="primary"
          @click="fillExample(item)"
        >
          {{ item }}
        </el-button>
      </el-form-item>
    </el-form>

    <el-empty
      v-if="!result"
      description="输入批次号、物料编码或单据号，查看这条链路上发生过的入库、出库、检验与不良"
    />

    <template v-else>
      <el-row :gutter="12" class="mb-3">
        <el-col :span="6">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">匹配方式</div>
            <div class="stat-value">{{ result.matchedBy }}</div>
            <div class="stat-hint">
              {{
                result.material
                  ? `${result.material.materialName}（${result.material.materialCode}）`
                  : result.keyword
              }}
            </div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">批次 / 在库总量</div>
            <div class="stat-value">
              {{ summary?.batchCount }}<span class="stat-unit">批</span>
              <span class="mx-1 text-(--el-text-color-secondary)">/</span>
              {{ summary?.totalQty }}<span class="stat-unit">件</span>
            </div>
            <div class="stat-hint">
              累计入库 {{ summary?.inQty }} · 累计出库 {{ summary?.outQty }}
            </div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">检验 / 不良单</div>
            <div class="stat-value">
              {{ summary?.inspectionCount
              }}<span class="stat-unit">次检验</span>
              <span class="mx-1 text-(--el-text-color-secondary)">/</span>
              {{ summary?.defectCount }}<span class="stat-unit">单不良</span>
            </div>
            <div class="stat-hint">检验与不良都挂在同一批次上</div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card shadow="never" class="stat-card">
            <div class="stat-label">累计不良数量</div>
            <div class="stat-value text-(--el-color-danger)">
              {{ summary?.defectQty }}<span class="stat-unit">件</span>
            </div>
            <div class="stat-hint">含未处理的，处理完不会消失</div>
          </el-card>
        </el-col>
      </el-row>

      <el-row :gutter="12">
        <el-col :span="14">
          <el-card shadow="never" class="panel-card">
            <el-tabs v-model="activeTab">
              <el-tab-pane label="时间线" name="timeline">
                <el-timeline
                  v-if="result.timeline.length"
                  class="max-h-130 overflow-auto pr-2"
                >
                  <el-timeline-item
                    v-for="(item, index) in result.timeline"
                    :key="`${item.time}-${index}`"
                    :timestamp="item.time"
                    placement="top"
                    :color="typeColor(item.type)"
                  >
                    <div class="flex items-baseline gap-2">
                      <el-tag
                        :color="typeColor(item.type)"
                        effect="dark"
                        size="small"
                      >
                        {{ item.type }}
                      </el-tag>
                      <span class="font-medium">{{ item.title }}</span>
                      <span
                        v-if="item.qty"
                        class="ml-auto text-sm"
                        :class="
                          item.qty > 0
                            ? 'text-(--el-color-success)'
                            : 'text-(--el-color-danger)'
                        "
                      >
                        {{ item.qty > 0 ? "+" : "" }}{{ item.qty }}
                      </span>
                    </div>
                    <div class="mt-1 text-xs text-(--el-text-color-secondary)">
                      {{ item.detail }}
                      <span v-if="item.balance !== null"
                        >｜结存 {{ item.balance }}</span
                      >
                      <span v-if="item.operator">｜{{ item.operator }}</span>
                    </div>
                  </el-timeline-item>
                </el-timeline>
                <el-empty v-else description="这条链路上还没有流动记录" />
              </el-tab-pane>

              <el-tab-pane
                :label="`出入库流水 ${result.moves.length}`"
                name="moves"
              >
                <el-table
                  :data="result.moves"
                  size="small"
                  table-layout="auto"
                  max-height="520"
                >
                  <el-table-column prop="time" label="时间" min-width="140" />
                  <el-table-column
                    prop="docNo"
                    label="单据号"
                    min-width="130"
                  />
                  <el-table-column prop="docType" label="类型" width="110" />
                  <el-table-column
                    prop="batchNo"
                    label="批次号"
                    min-width="130"
                  />
                  <el-table-column label="数量" width="90" align="right">
                    <template #default="{ row }">
                      <span
                        :class="
                          row.direction === 'in'
                            ? 'text-(--el-color-success)'
                            : 'text-(--el-color-danger)'
                        "
                      >
                        {{ row.direction === "in" ? "+" : "-" }}{{ row.qty }}
                      </span>
                    </template>
                  </el-table-column>
                  <el-table-column
                    prop="balance"
                    label="结存"
                    width="80"
                    align="right"
                  />
                  <el-table-column prop="operator" label="操作人" width="90" />
                </el-table>
              </el-tab-pane>

              <el-tab-pane
                :label="`检验记录 ${result.inspections.length}`"
                name="inspections"
              >
                <el-table
                  :data="result.inspections"
                  size="small"
                  table-layout="auto"
                  max-height="520"
                >
                  <el-table-column
                    prop="inspectionNo"
                    label="检验单号"
                    min-width="150"
                  />
                  <el-table-column
                    prop="batchNo"
                    label="批次号"
                    min-width="130"
                  />
                  <el-table-column
                    prop="qty"
                    label="检验数"
                    width="90"
                    align="right"
                  />
                  <el-table-column
                    prop="okQty"
                    label="合格"
                    width="80"
                    align="right"
                  />
                  <el-table-column
                    prop="ngQty"
                    label="不良"
                    width="80"
                    align="right"
                  />
                  <el-table-column
                    prop="defectCode"
                    label="不良代码"
                    min-width="110"
                  />
                  <el-table-column prop="inspector" label="检验员" width="90" />
                  <el-table-column
                    prop="inspTime"
                    label="检验时间"
                    min-width="140"
                  />
                </el-table>
              </el-tab-pane>

              <el-tab-pane
                :label="`不良记录 ${result.defects.length}`"
                name="defects"
              >
                <el-table
                  :data="result.defects"
                  size="small"
                  table-layout="auto"
                  max-height="520"
                >
                  <el-table-column
                    prop="defectNo"
                    label="不良单号"
                    min-width="150"
                  />
                  <el-table-column
                    prop="batchNo"
                    label="批次号"
                    min-width="130"
                  />
                  <el-table-column
                    prop="qty"
                    label="数量"
                    width="80"
                    align="right"
                  />
                  <el-table-column
                    prop="defectCode"
                    label="不良代码"
                    min-width="110"
                  />
                  <el-table-column
                    prop="process"
                    label="处理方式"
                    width="110"
                  />
                  <el-table-column prop="status" label="状态" width="90" />
                  <el-table-column prop="owner" label="责任人" width="90" />
                  <el-table-column
                    prop="createdAt"
                    label="创建时间"
                    min-width="140"
                  />
                </el-table>
              </el-tab-pane>
            </el-tabs>
          </el-card>
        </el-col>

        <el-col :span="10">
          <el-card shadow="never" class="panel-card">
            <template #header>
              <span class="font-medium">批次清单</span>
            </template>
            <el-table
              :data="result.batches"
              size="small"
              table-layout="auto"
              max-height="560"
            >
              <el-table-column prop="batchNo" label="批次号" min-width="130" />
              <el-table-column prop="materialName" label="物料" min-width="130">
                <template #default="{ row }">
                  <div class="leading-5">
                    <div>{{ row.materialName }}</div>
                    <div class="text-xs text-(--el-text-color-secondary)">
                      {{ row.materialCode }}
                    </div>
                  </div>
                </template>
              </el-table-column>
              <el-table-column prop="warehouse" label="仓库" width="110" />
              <el-table-column prop="location" label="库位" width="90" />
              <el-table-column label="在库" width="90" align="right">
                <template #default="{ row }">
                  <span
                    :class="
                      row.qty < row.safetyQty ? 'text-(--el-color-danger)' : ''
                    "
                  >
                    {{ row.qty }} {{ row.unit }}
                  </span>
                </template>
              </el-table-column>
              <el-table-column label="入 / 出" width="110" align="right">
                <template #default="{ row }">
                  <span class="text-(--el-color-success)"
                    >+{{ row.inQty }}</span
                  >
                  <span class="mx-1 text-(--el-text-color-secondary)">/</span>
                  <span class="text-(--el-color-danger)"
                    >-{{ row.outQty }}</span
                  >
                </template>
              </el-table-column>
              <el-table-column
                prop="movesCount"
                label="流水"
                width="80"
                align="right"
              />
            </el-table>
          </el-card>
        </el-col>
      </el-row>
    </template>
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

.stat-hint {
  margin-top: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.panel-card {
  min-height: 560px;
}
</style>
