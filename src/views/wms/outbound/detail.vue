<script setup lang="ts">
import { ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getOutboundDetail } from "./utils/api";
import { statusMap, typeMap } from "./utils/hook";
import type { OutboundDoc, OutboundStatus, OutboundType } from "./utils/types";

defineOptions({
  name: "WMSOutboundDetail"
});

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const data = ref<OutboundDoc | null>(null);

async function onFetch() {
  loading.value = true;
  try {
    const { code, data: detail } = await getOutboundDetail(
      Number(route.params.id)
    );
    data.value = code === 0 ? detail : null;
  } finally {
    loading.value = false;
  }
}

watch(() => route.params.id, onFetch, { immediate: true });

function goBack() {
  router.push("/wms/outbound");
}

const flow = [
  { title: "草稿", description: "录单，可修改明细" },
  { title: "待出库", description: "提交后校验可用库存" },
  { title: "已出库", description: "按批次扣减台账，写流水" }
];

function activeStep() {
  if (!data.value) return 0;
  if (data.value.status === "pending") return 1;
  if (data.value.status === "outed") return 2;
  return 0;
}
</script>

<template>
  <div v-loading="loading" class="main-content p-4">
    <el-card shadow="never">
      <div class="mb-4 flex items-center gap-3">
        <el-button text @click="goBack">← 返回出库单列表</el-button>
        <span class="text-lg font-medium">{{
          data?.docNo ?? "出库单详情"
        }}</span>
        <el-tag
          v-if="data"
          :type="(typeMap[data.type as OutboundType]?.type ?? 'info') as any"
          effect="plain"
        >
          {{ typeMap[data.type as OutboundType]?.label ?? data.type }}
        </el-tag>
        <el-tag
          v-if="data"
          :type="
            (statusMap[data.status as OutboundStatus]?.type ?? 'info') as any
          "
        >
          {{ statusMap[data.status as OutboundStatus]?.label ?? data.status }}
        </el-tag>
      </div>

      <el-descriptions v-if="data" border :column="3">
        <el-descriptions-item label="来源单号">{{
          data.sourceNo
        }}</el-descriptions-item>
        <el-descriptions-item label="仓库">{{
          data.warehouse
        }}</el-descriptions-item>
        <el-descriptions-item label="领用部门">{{
          data.dept
        }}</el-descriptions-item>
        <el-descriptions-item label="收货人">{{
          data.receiver
        }}</el-descriptions-item>
        <el-descriptions-item label="经办人">{{
          data.handler
        }}</el-descriptions-item>
        <el-descriptions-item label="单据日期">{{
          data.docDate
        }}</el-descriptions-item>
        <el-descriptions-item label="合计数量">{{
          data.totalQty
        }}</el-descriptions-item>
        <el-descriptions-item label="合计金额"
          >{{ data.totalAmount }} 元</el-descriptions-item
        >
        <el-descriptions-item label="审核人">{{
          data.auditor || "-"
        }}</el-descriptions-item>
        <el-descriptions-item label="出库时间">{{
          data.auditTime || "-"
        }}</el-descriptions-item>
        <el-descriptions-item label="备注" :span="3">{{
          data.remark || "-"
        }}</el-descriptions-item>
      </el-descriptions>
    </el-card>

    <el-card shadow="never" class="mt-4">
      <div class="mb-3 text-sm font-medium">
        出库明细（按批次出库，审核时扣减库存）
      </div>
      <el-table
        :data="data?.items ?? []"
        border
        size="small"
        table-layout="auto"
      >
        <el-table-column type="index" label="#" width="60" align="center" />
        <el-table-column prop="materialCode" label="物料编码" min-width="140" />
        <el-table-column prop="materialName" label="物料名称" min-width="140" />
        <el-table-column prop="spec" label="规格" min-width="120" />
        <el-table-column prop="batchNo" label="批次号" width="150" />
        <el-table-column
          prop="qty"
          label="出库数量"
          width="100"
          align="center"
        />
        <el-table-column prop="unit" label="单位" width="70" align="center" />
        <el-table-column prop="price" label="单价" width="90" align="right" />
        <el-table-column prop="amount" label="金额" width="110" align="right">
          <template #default="{ row }">
            {{ Number(row.amount).toFixed(2) }}
          </template>
        </el-table-column>
        <el-table-column prop="location" label="库位" width="100" />
      </el-table>
    </el-card>

    <el-card shadow="never" class="mt-4">
      <div class="mb-2 text-sm font-medium">状态流转</div>
      <el-steps :active="activeStep()" align-center finish-status="success">
        <el-step
          v-for="step in flow"
          :key="step.title"
          :title="step.title"
          :description="step.description"
        />
      </el-steps>
    </el-card>
  </div>
</template>
