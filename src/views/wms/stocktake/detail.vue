<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import { hasPerm } from "@/utils/perm";
import {
  auditStockTake,
  deleteStockTake,
  getStockTakeDetail,
  saveStockTake,
  submitStockTake
} from "./utils/api";
import { statusMap } from "./utils/hook";
import type { StockTakeDoc, StockTakeItem } from "./utils/types";

defineOptions({ name: "WMSStockTakeDetail" });

const route = useRoute();
const router = useRouter();
const loading = ref(false);
const saving = ref(false);
const doc = ref<StockTakeDoc | null>(null);

const editable = computed(() => doc.value?.status === "draft");
const items = computed<StockTakeItem[]>(() => doc.value?.items ?? []);

const diffRows = computed(() => items.value.filter(item => diffOf(item) !== 0));

const summary = computed(() => {
  let gain = 0;
  let loss = 0;
  diffRows.value.forEach(item => {
    const diff = diffOf(item);
    if (diff > 0) gain += diff;
    else loss += -diff;
  });
  return {
    total: items.value.length,
    diffCount: diffRows.value.length,
    gain,
    loss,
    filled: items.value.filter(
      item => item.realQty !== null && item.realQty !== undefined
    ).length
  };
});

function diffOf(item: StockTakeItem) {
  if (item.realQty === null || item.realQty === undefined) return 0;
  return Number(item.realQty) - Number(item.bookQty);
}

function statusType(status: string) {
  return statusMap[status as keyof typeof statusMap]?.type ?? "info";
}

function statusLabel(status: string) {
  return statusMap[status as keyof typeof statusMap]?.label ?? status;
}

async function onFetch() {
  loading.value = true;
  try {
    const { data, code } = await getStockTakeDetail(String(route.params.id));
    if (code !== 0) {
      message("盘点单不存在", { type: "error" });
      return;
    }
    // 快照行补齐字段，避免模板里到处判空
    doc.value = {
      ...data,
      items: (data.items || []).map(item => ({
        ...item,
        realQty: item.realQty === undefined ? null : item.realQty,
        diff: item.diff ?? 0,
        reason: item.reason ?? ""
      }))
    };
  } finally {
    loading.value = false;
  }
}

async function handleSave() {
  if (!doc.value) return;
  saving.value = true;
  try {
    const payload = {
      id: doc.value.id,
      warehouse: doc.value.warehouse,
      operator: doc.value.operator,
      takeDate: doc.value.takeDate,
      remark: doc.value.remark,
      items: items.value.map(item => ({
        ...item,
        diff: diffOf(item)
      }))
    };
    const { code, message: msg } = await saveStockTake(payload);
    message(msg || (code === 0 ? "已保存" : "保存失败"), {
      type: code === 0 ? "success" : "error"
    });
    if (code === 0) onFetch();
  } finally {
    saving.value = false;
  }
}

async function handleSubmit() {
  if (!doc.value) return;
  if (summary.value.filled < summary.value.total) {
    message(
      `还有 ${summary.value.total - summary.value.filled} 行没录实盘数量`,
      { type: "warning" }
    );
    return;
  }
  try {
    await ElMessageBox.confirm(
      `提交后实盘数量就不能改了。本次差异 ${summary.value.diffCount} 行（盈 ${summary.value.gain} / 亏 ${summary.value.loss}），确认提交？`,
      "提交盘点",
      { type: "warning", draggable: true }
    );
  } catch {
    return;
  }
  await handleSave();
  const { code, message: msg } = await submitStockTake(doc.value.id);
  message(msg || (code === 0 ? "已提交" : "提交失败"), {
    type: code === 0 ? "success" : "error"
  });
  if (code === 0) onFetch();
}

async function handleAudit() {
  if (!doc.value) return;
  try {
    await ElMessageBox.confirm(
      "审核会按「实盘 - 账面」调整库存并写入出入库流水，调完不能撤销，确认调账？",
      "审核调账",
      { type: "warning", draggable: true }
    );
  } catch {
    return;
  }
  const { code, message: msg } = await auditStockTake(doc.value.id);
  message(msg || (code === 0 ? "已调账" : "调账失败"), {
    type: code === 0 ? "success" : "error"
  });
  if (code === 0) onFetch();
}

async function handleDelete() {
  if (!doc.value) return;
  try {
    await ElMessageBox.confirm(
      `确认删除盘点单 ${doc.value.docNo} 吗？`,
      "删除确认",
      { type: "warning", draggable: true }
    );
  } catch {
    return;
  }
  const { code } = await deleteStockTake(doc.value.id);
  message(code === 0 ? "已删除" : "删除失败", {
    type: code === 0 ? "success" : "error"
  });
  if (code === 0) router.push("/wms/stocktake");
}

function goBack() {
  router.push("/wms/stocktake");
}

onMounted(onFetch);
</script>

<template>
  <div v-loading="loading" class="main p-4">
    <el-card shadow="never" class="mb-3">
      <div class="mb-4 flex items-center gap-3">
        <el-button link type="primary" @click="goBack"
          >← 返回盘点列表</el-button
        >
        <span class="text-lg font-semibold">{{ doc?.docNo || "-" }}</span>
        <el-tag v-if="doc" :type="statusType(doc.status)" effect="plain">
          {{ statusLabel(doc.status) }}
        </el-tag>
      </div>
      <el-descriptions v-if="doc" :column="4" border>
        <el-descriptions-item label="盘点仓库">{{
          doc.warehouse
        }}</el-descriptions-item>
        <el-descriptions-item label="盘点日期">{{
          doc.takeDate
        }}</el-descriptions-item>
        <el-descriptions-item label="盘点人">{{
          doc.operator
        }}</el-descriptions-item>
        <el-descriptions-item label="明细行数">{{
          summary.total
        }}</el-descriptions-item>
        <el-descriptions-item label="差异行数">{{
          summary.diffCount
        }}</el-descriptions-item>
        <el-descriptions-item label="盘盈合计">
          <span class="text-(--el-color-success)">{{ summary.gain }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="盘亏合计">
          <span class="text-(--el-color-danger)">{{ summary.loss }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="审核人 / 调账时间">
          {{ doc.auditor || "-" }} / {{ doc.adjustTime || "-" }}
        </el-descriptions-item>
        <el-descriptions-item label="备注" :span="4">{{
          doc.remark || "-"
        }}</el-descriptions-item>
      </el-descriptions>
    </el-card>

    <el-card shadow="never" class="mb-3">
      <div class="mb-3 flex-bc">
        <div>
          <span class="text-base font-semibold">盘点明细</span>
          <span class="ml-2 text-xs text-(--el-text-color-secondary)">
            账面数量是建单时的快照，实盘数量自己数
          </span>
        </div>
        <div class="flex items-center gap-2">
          <el-button
            v-if="editable && hasPerm('wms:stocktake:create')"
            :loading="saving"
            @click="handleSave"
          >
            保存实盘
          </el-button>
          <el-button
            v-if="editable && hasPerm('wms:stocktake:submit')"
            type="primary"
            @click="handleSubmit"
          >
            提交待审核
          </el-button>
          <el-button
            v-if="doc?.status === 'pending' && hasPerm('wms:stocktake:audit')"
            type="success"
            @click="handleAudit"
          >
            审核调账
          </el-button>
          <el-button
            v-if="editable && hasPerm('wms:stocktake:delete')"
            type="danger"
            plain
            @click="handleDelete"
          >
            删除
          </el-button>
        </div>
      </div>
      <el-table :data="items" border table-layout="auto" max-height="480">
        <el-table-column type="index" label="#" width="52" align="center" />
        <el-table-column prop="materialCode" label="物料编码" min-width="140" />
        <el-table-column prop="materialName" label="物料名称" min-width="120" />
        <el-table-column prop="spec" label="规格" min-width="110" />
        <el-table-column prop="batchNo" label="批次号" min-width="140" />
        <el-table-column prop="location" label="库位" width="90" />
        <el-table-column
          prop="bookQty"
          label="账面数量"
          width="100"
          align="center"
        />
        <el-table-column label="实盘数量" width="150" align="center">
          <template #default="{ row }">
            <el-input-number
              v-if="editable"
              v-model="row.realQty"
              :min="0"
              :controls-position="'right'"
              size="small"
              class="w-28!"
              @change="row.diff = diffOf(row as any)"
            />
            <span v-else>{{ row.realQty ?? "-" }}</span>
          </template>
        </el-table-column>
        <el-table-column label="差异" width="90" align="center">
          <template #default="{ row }">
            <span
              :class="
                diffOf(row as any) > 0
                  ? 'text-(--el-color-success)'
                  : diffOf(row as any) < 0
                    ? 'text-(--el-color-danger)'
                    : ''
              "
            >
              {{
                diffOf(row as any) > 0
                  ? `+${diffOf(row as any)}`
                  : diffOf(row as any)
              }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="reason" label="差异原因" min-width="160">
          <template #default="{ row }">
            <el-input
              v-if="editable && diffOf(row as any) !== 0"
              v-model="row.reason"
              size="small"
              placeholder="盘盈/盘亏的原因"
            />
            <span v-else>{{ row.reason || "-" }}</span>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-card v-if="doc" shadow="never">
      <div class="mb-4 text-base font-semibold">状态流转</div>
      <el-steps
        :active="doc.status === 'draft' ? 0 : doc.status === 'pending' ? 1 : 2"
        finish-status="success"
        align-center
      >
        <el-step title="草稿" description="录实盘数量，可改可删" />
        <el-step title="待审核" description="实盘已定，账面未调" />
        <el-step title="已调整" description="差异写入库存流水" />
      </el-steps>
    </el-card>
  </div>
</template>
