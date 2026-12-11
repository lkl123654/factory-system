<script setup lang="ts">
import { useSchedule } from "./utils/hook";
import { hasPerm } from "@/utils/perm";
import ScheduleForm from "./form/index.vue";
import AddFill from "~icons/ri/add-circle-line";
import Refresh from "~icons/ep/refresh";
import ArrowLeft from "~icons/ep/arrow-left";
import ArrowRight from "~icons/ep/arrow-right";
import EditPen from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";

defineOptions({ name: "MESSchedule" });

const {
  loading,
  week,
  formVisible,
  editingRow,
  presetMachine,
  presetDate,
  days,
  machines,
  entries,
  pendingOrders,
  stats,
  rangeText,
  weekStart,
  fetchWeek,
  goPrevWeek,
  goNextWeek,
  goThisWeek,
  entriesAt,
  loadRate,
  loadText,
  loadColor,
  openCreate,
  openEdit,
  handleDelete,
  statusText
} = useSchedule();
</script>

<template>
  <div v-loading="loading" class="main-content">
    <el-row :gutter="12" class="mb-3">
      <el-col :span="4">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">本周排程</div>
          <div class="stat-value">
            {{ stats.entries }}<span class="stat-unit">单</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">计划数量</div>
          <div class="stat-value">
            {{ stats.planQty }}<span class="stat-unit">件</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">占用机台</div>
          <div class="stat-value">
            {{ stats.busyMachines
            }}<span class="stat-unit">/ {{ stats.totalMachines }}</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">平均负荷</div>
          <div class="stat-value">
            {{ stats.avgRate }}<span class="stat-unit">%</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="5">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">超产能 / 待排工单</div>
          <div class="stat-value">
            <span :class="stats.overload ? 'text-[#f56c6c]' : ''">{{
              stats.overload
            }}</span>
            <span class="stat-unit">格 / {{ stats.pendingOrders }} 单</span>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="mb-3">
      <template #header>
        <div class="flex-bc">
          <div class="flex items-center gap-3">
            <span>机台周计划</span>
            <span class="text-xs text-(--el-text-color-secondary)">
              {{ rangeText }} · 一台机一天按 8 小时算，排超了会被拦住
            </span>
          </div>
          <div class="flex items-center gap-2">
            <el-button :icon="ArrowLeft" size="small" @click="goPrevWeek"
              >上一周</el-button
            >
            <el-button size="small" @click="goThisWeek">本周</el-button>
            <el-button :icon="ArrowRight" size="small" @click="goNextWeek"
              >下一周</el-button
            >
            <el-button
              :icon="Refresh"
              size="small"
              @click="fetchWeek(weekStart)"
              >刷新</el-button
            >
            <el-button
              v-if="hasPerm('mes:schedule:create')"
              type="primary"
              size="small"
              :icon="AddFill"
              @click="openCreate()"
            >
              新建排程
            </el-button>
          </div>
        </div>
      </template>

      <div class="week-grid">
        <div class="grid-head">
          <div class="machine-col">机台</div>
          <div v-for="day in days" :key="day.date" class="day-col head">
            <div>{{ day.label }}</div>
            <div class="text-xs text-(--el-text-color-secondary)">
              {{ day.short }}
            </div>
          </div>
        </div>

        <div v-for="machine in machines" :key="machine.code" class="grid-row">
          <div class="machine-col">
            <div class="machine-name">{{ machine.code }}</div>
            <div class="text-xs text-(--el-text-color-secondary)">
              {{ machine.name.replace(machine.code, "").trim() || "工位" }}
            </div>
          </div>
          <div
            v-for="day in days"
            :key="machine.code + day.date"
            class="day-col"
            :class="{ 'is-clickable': hasPerm('mes:schedule:create') }"
            @click="
              hasPerm('mes:schedule:create') &&
              openCreate(machine.code, day.date)
            "
          >
            <div class="load-bar">
              <div
                class="load-fill"
                :style="{
                  width: loadRate(machine.code, day.date) + '%',
                  background: loadColor(machine.code, day.date)
                }"
              />
            </div>
            <div class="load-text">{{ loadText(machine.code, day.date) }}</div>
            <div
              v-for="entry in entriesAt(machine.code, day.date)"
              :key="entry.id"
              class="entry-chip"
              :class="{
                running: entry.status === 'running',
                done: entry.status === 'done'
              }"
              @click.stop="openEdit(entry)"
            >
              <div class="entry-no">{{ entry.workOrderNo }}</div>
              <div class="entry-product">{{ entry.productName }}</div>
              <div class="entry-qty">
                {{ entry.finishedQty }} / {{ entry.planQty }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </el-card>

    <el-card shadow="never">
      <template #header>
        <div class="flex-bc">
          <span>本周排程明细</span>
          <span class="text-xs text-(--el-text-color-secondary)">
            共 {{ entries.length }} 条 · 已排未完工的工单会占着机台产能
          </span>
        </div>
      </template>
      <el-table :data="entries" table-layout="auto" border size="small">
        <el-table-column prop="workOrderNo" label="工单号" min-width="140" />
        <el-table-column prop="productName" label="产品" min-width="170" />
        <el-table-column prop="customer" label="客户" min-width="150" />
        <el-table-column prop="machine" label="机台" width="110" />
        <el-table-column label="排程日期" min-width="195">
          <template #default="{ row }">
            {{ row.startDate }} ~ {{ row.endDate }}
          </template>
        </el-table-column>
        <el-table-column label="计划 / 已完工" width="130" align="center">
          <template #default="{ row }"
            >{{ row.finishedQty }} / {{ row.planQty }}</template
          >
        </el-table-column>
        <el-table-column
          prop="hours"
          label="预计工时"
          width="100"
          align="center"
        />
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag
              size="small"
              :type="
                row.status === 'running'
                  ? 'primary'
                  : row.status === 'done'
                    ? 'success'
                    : 'info'
              "
            >
              {{ statusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="owner" label="计划员" width="100" />
        <el-table-column label="操作" width="150" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-if="hasPerm('mes:schedule:edit')"
              link
              type="primary"
              size="small"
              :icon="EditPen"
              @click="openEdit(row as any)"
            >
              调整
            </el-button>
            <el-button
              v-if="hasPerm('mes:schedule:delete')"
              link
              type="danger"
              size="small"
              :icon="Delete"
              @click="handleDelete(row as any)"
            >
              取消
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <ScheduleForm
      v-model:visible="formVisible"
      :row="editingRow"
      :preset-machine="presetMachine"
      :preset-date="presetDate"
      :pending-orders="pendingOrders"
      :machines="machines"
      @submitted="fetchWeek(weekStart)"
    />
  </div>
</template>

<style scoped lang="scss">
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

.week-grid {
  overflow: hidden;
  border: 1px solid var(--el-border-color-light);
  border-radius: 4px;
}

.grid-head,
.grid-row {
  display: grid;
  grid-template-columns: 130px repeat(7, minmax(120px, 1fr));
}

.grid-head {
  font-size: 13px;
  font-weight: 600;
  background: var(--el-fill-color-light);
}

.machine-col {
  padding: 8px 10px;
  border-right: 1px solid var(--el-border-color-lighter);
}

.day-col {
  min-height: 74px;
  padding: 6px 8px;
  border-right: 1px solid var(--el-border-color-lighter);
}

.day-col.head {
  min-height: 0;
  text-align: center;
}

.grid-row {
  border-top: 1px solid var(--el-border-color-lighter);
}

.grid-row:hover {
  background: var(--el-fill-color-lighter);
}

.machine-name {
  font-size: 13px;
  font-weight: 600;
}

.day-col.is-clickable {
  cursor: pointer;
}

.load-bar {
  height: 4px;
  overflow: hidden;
  background: var(--el-fill-color);
  border-radius: 2px;
}

.load-fill {
  height: 100%;
  transition: width 0.2s;
}

.load-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

.entry-chip {
  padding: 4px 6px;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.4;
  cursor: pointer;
  background: var(--el-fill-color-light);
  border-left: 3px solid var(--el-color-info);
  border-radius: 4px;
}

.entry-chip.running {
  background: var(--el-color-primary-light-9);
  border-left-color: var(--el-color-primary);
}

.entry-chip.done {
  background: var(--el-color-success-light-9);
  border-left-color: var(--el-color-success);
}

.entry-no {
  font-weight: 600;
}

.entry-product,
.entry-qty {
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}
</style>
