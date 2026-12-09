<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { getWorkOrderList } from "@/views/mes/workorder/utils/api";
import { statusMap } from "@/views/mes/workorder/utils/hook";
import { getReportStats } from "@/views/mes/report/utils/api";
import { getInboundList } from "@/views/wms/inbound/utils/api";
import {
  statusMap as inboundStatusMap,
  typeMap as inboundTypeMap
} from "@/views/wms/inbound/utils/hook";
import type { WorkOrder } from "@/views/mes/workorder/utils/types";
import type {
  InboundDoc,
  InboundStatus,
  InboundType
} from "@/views/wms/inbound/utils/types";

import WorkOrderIcon from "~icons/ri/file-list-3-line";
import ReportIcon from "~icons/ri/edit-box-line";
import InboundIcon from "~icons/ri/archive-line";

defineOptions({
  name: "Welcome"
});

const router = useRouter();

const loading = ref(false);
const workorders = ref<WorkOrder[]>([]);
const inbounds = ref<InboundDoc[]>([]);

const stats = reactive({
  orderTotal: 0,
  running: 0,
  reportTotal: 0,
  okQty: 0,
  ngQty: 0,
  rate: 0,
  stopMinutes: 0,
  inboundTotal: 0
});

const quickLinks = [
  {
    label: "生产工单",
    desc: "开工单、排工艺路线",
    path: "/mes/workorder",
    icon: WorkOrderIcon
  },
  {
    label: "车间报工",
    desc: "报合格 / 不良 / 停机",
    path: "/mes-execution/report",
    icon: ReportIcon
  },
  {
    label: "入库管理",
    desc: "到货建单、送检入库",
    path: "/wms/inbound",
    icon: InboundIcon
  }
];

function percent(row: any) {
  const total = Number(row.qty) || 1;
  return Math.min(100, Math.round((Number(row.finishedQty) / total) * 100));
}

function woStatus(row: any) {
  return statusMap[row.status]?.label ?? row.status;
}

function woStatusType(row: any) {
  return (statusMap[row.status]?.type ?? "info") as any;
}

function ibType(row: any) {
  return inboundTypeMap[row.type as InboundType]?.label ?? row.type;
}

function ibTypeTag(row: any): any {
  return inboundTypeMap[row.type as InboundType]?.type ?? "info";
}

function ibStatus(row: any) {
  return inboundStatusMap[row.status as InboundStatus]?.label ?? row.status;
}

function ibStatusType(row: any) {
  return (inboundStatusMap[row.status as InboundStatus]?.type ?? "info") as any;
}

async function fetchData() {
  loading.value = true;
  try {
    const [wo, rp, ib] = await Promise.all([
      getWorkOrderList({ currentPage: 1, pageSize: 50 }),
      getReportStats(),
      getInboundList({ currentPage: 1, pageSize: 5 })
    ]);
    const woList = wo.data?.list ?? [];
    workorders.value = woList.slice(0, 5);
    stats.orderTotal = wo.data?.total ?? 0;
    stats.running = woList.filter(
      item => item.status === "producing" || item.status === "dispatched"
    ).length;

    const rpStats = rp.data;
    if (rpStats) {
      stats.reportTotal = rpStats.total;
      stats.okQty = rpStats.okQty;
      stats.ngQty = rpStats.ngQty;
      stats.rate = rpStats.rate;
      stats.stopMinutes = rpStats.stopMinutes;
    }

    inbounds.value = ib.data?.list ?? [];
    stats.inboundTotal = ib.data?.total ?? 0;
  } finally {
    loading.value = false;
  }
}

onMounted(fetchData);
</script>

<template>
  <div v-loading="loading" class="main-content">
    <el-row :gutter="12" class="mb-3">
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">工单总数</div>
          <div class="stat-value">
            {{ stats.orderTotal }}<span class="stat-unit">张</span>
          </div>
          <div class="stat-hint">
            已派工 / 生产中的有 {{ stats.running }} 张
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">报工记录</div>
          <div class="stat-value">
            {{ stats.reportTotal }}<span class="stat-unit">条</span>
          </div>
          <div class="stat-hint">
            合格 {{ stats.okQty }} / 不良 {{ stats.ngQty }}
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">综合良率</div>
          <div class="stat-value">
            {{ stats.rate }}<span class="stat-unit">%</span>
          </div>
          <div class="stat-hint">合格数 ÷ 报工总件数</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">累计停机</div>
          <div class="stat-value">
            {{ stats.stopMinutes }}<span class="stat-unit">分钟</span>
          </div>
          <div class="stat-hint">停机需记原因，用于算 OEE</div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="12">
      <el-col :span="16">
        <el-card shadow="never" class="mb-3">
          <template #header>
            <div class="card-header">
              <span>最近生产工单</span>
              <el-button
                link
                type="primary"
                @click="router.push('/mes/workorder')"
              >
                全部工单 →
              </el-button>
            </div>
          </template>
          <el-table :data="workorders" table-layout="auto" style="width: 100%">
            <el-table-column prop="orderNo" label="工单号" min-width="130" />
            <el-table-column prop="customer" label="客户" min-width="120" />
            <el-table-column prop="productName" label="产品" min-width="150" />
            <el-table-column label="完工进度" min-width="160">
              <template #default="{ row }">
                <el-progress
                  :percentage="percent(row)"
                  :stroke-width="10"
                  :status="percent(row) >= 100 ? 'success' : ''"
                />
                <div
                  class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]"
                >
                  {{ row.finishedQty }} / {{ row.qty }}
                </div>
              </template>
            </el-table-column>
            <el-table-column label="状态" min-width="90">
              <template #default="{ row }">
                <el-tag :type="woStatusType(row)" size="small">
                  {{ woStatus(row) }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </el-card>

        <el-card shadow="never">
          <template #header>
            <div class="card-header">
              <span>最近入库单</span>
              <el-button
                link
                type="primary"
                @click="router.push('/wms/inbound')"
              >
                全部入库单 →
              </el-button>
            </div>
          </template>
          <el-table :data="inbounds" table-layout="auto" style="width: 100%">
            <el-table-column prop="docNo" label="入库单号" min-width="130" />
            <el-table-column label="类型" min-width="100">
              <template #default="{ row }">
                <el-tag :type="ibTypeTag(row)" size="small">
                  {{ ibType(row) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="partner" label="往来单位" min-width="150" />
            <el-table-column
              prop="totalQty"
              label="数量"
              width="90"
              align="right"
            />
            <el-table-column label="状态" min-width="90">
              <template #default="{ row }">
                <el-tag :type="ibStatusType(row)" size="small">
                  {{ ibStatus(row) }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>

      <el-col :span="8">
        <el-card shadow="never" class="mb-3">
          <template #header>
            <span class="card-header">常用入口</span>
          </template>
          <div
            v-for="item in quickLinks"
            :key="item.path"
            class="quick-link"
            @click="router.push(item.path)"
          >
            <el-icon class="quick-icon">
              <component :is="useRenderIcon(item.icon)" />
            </el-icon>
            <div>
              <div class="quick-label">{{ item.label }}</div>
              <div class="quick-desc">{{ item.desc }}</div>
            </div>
          </div>
        </el-card>

        <el-card shadow="never">
          <template #header>
            <span class="card-header">说明</span>
          </template>
          <div class="tip">
            首页数据取自工单、报工、入库三组接口，接真实后端后自动换成真实数据。
          </div>
          <div class="tip">
            现在共 {{ stats.orderTotal }} 张工单、{{ stats.inboundTotal }}
            张入库单；没有数据时先去「生产工单」建单，再到「车间报工」登记。
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped lang="scss">
.main-content {
  margin: 20px 20px 0 !important;
}

.stat-card {
  :deep(.el-card__body) {
    padding: 14px 16px;
  }
}

.stat-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.stat-value {
  margin-top: 4px;
  font-size: 22px;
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
  margin-top: 6px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 600;
}

.quick-link {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px 8px;
  cursor: pointer;
  border-radius: 6px;

  &:hover {
    background: var(--el-fill-color-light);
  }
}

.quick-icon {
  font-size: 20px;
  color: var(--el-color-primary);
}

.quick-label {
  font-size: 14px;
}

.quick-desc {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.tip {
  margin-bottom: 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}
</style>
