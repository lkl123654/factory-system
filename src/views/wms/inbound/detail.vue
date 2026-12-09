<script setup lang="ts">
import { ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getInboundDetail } from "./utils/api";
import { statusMap, typeMap } from "./utils/hook";
import type { InboundDoc, InboundStatus, InboundType } from "./utils/types";

defineOptions({
  name: "WMSInboundDetail"
});

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const data = ref<InboundDoc | null>(null);

async function onFetch() {
  loading.value = true;
  try {
    const { code, data: detail } = await getInboundDetail(
      Number(route.params.id)
    );
    data.value = code === 0 ? detail : null;
  } finally {
    loading.value = false;
  }
}

watch(() => route.params.id, onFetch, { immediate: true });

function goBack() {
  router.push("/wms/inbound");
}
</script>

<template>
  <div v-loading="loading" class="main-content p-4">
    <el-card shadow="never">
      <div class="mb-4 flex items-center gap-3">
        <el-button text @click="goBack">← 返回入库单列表</el-button>
        <span class="text-lg font-medium">{{
          data?.docNo ?? "入库单详情"
        }}</span>
        <el-tag
          v-if="data"
          :type="(typeMap[data.type as InboundType]?.type ?? 'info') as any"
          effect="plain"
        >
          {{ typeMap[data.type as InboundType]?.label ?? data.type }}
        </el-tag>
        <el-tag
          v-if="data"
          :type="
            (statusMap[data.status as InboundStatus]?.type ?? 'info') as any
          "
        >
          {{ statusMap[data.status as InboundStatus]?.label ?? data.status }}
        </el-tag>
      </div>

      <el-descriptions v-if="data" border :column="3">
        <el-descriptions-item label="来源单号">{{
          data.sourceNo
        }}</el-descriptions-item>
        <el-descriptions-item label="仓库">{{
          data.warehouse
        }}</el-descriptions-item>
        <el-descriptions-item label="往来单位">{{
          data.partner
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
        <el-descriptions-item label="合计金额">
          {{ Number(data.totalAmount).toFixed(2) }} 元
        </el-descriptions-item>
        <el-descriptions-item label="质检人">{{
          data.auditor || "-"
        }}</el-descriptions-item>
        <el-descriptions-item label="入库时间">{{
          data.auditTime || "-"
        }}</el-descriptions-item>
        <el-descriptions-item label="备注" :span="3">{{
          data.remark || "-"
        }}</el-descriptions-item>
      </el-descriptions>
    </el-card>

    <el-card shadow="never" class="mt-4">
      <div class="mb-3 text-sm font-medium">
        入库明细（合格 / 待检 / 不良分栏，批次可追溯）
      </div>
      <el-table
        :data="data?.items ?? []"
        row-key="id"
        border
        table-layout="auto"
      >
        <el-table-column type="index" label="#" width="60" align="center" />
        <el-table-column prop="materialCode" label="物料编码" min-width="140" />
        <el-table-column prop="materialName" label="物料名称" min-width="140" />
        <el-table-column prop="spec" label="规格" min-width="110" />
        <el-table-column prop="batchNo" label="批次号" min-width="150" />
        <el-table-column prop="qty" label="数量" width="90" align="center" />
        <el-table-column prop="unit" label="单位" width="70" align="center" />
        <el-table-column prop="okQty" label="合格" width="90" align="center" />
        <el-table-column
          prop="pendingQty"
          label="待检"
          width="90"
          align="center"
        />
        <el-table-column prop="ngQty" label="不良" width="90" align="center" />
        <el-table-column prop="price" label="单价" width="90" align="right" />
        <el-table-column prop="amount" label="金额" width="110" align="right">
          <template #default="{ row }">{{
            Number(row.amount).toFixed(2)
          }}</template>
        </el-table-column>
        <el-table-column prop="location" label="库位" width="100" />
      </el-table>
    </el-card>

    <el-card shadow="never" class="mt-4">
      <div class="mb-3 text-sm font-medium">状态流转</div>
      <el-steps
        :active="
          data?.status === 'stocked' ? 3 : data?.status === 'pending' ? 2 : 1
        "
        align-center
      >
        <el-step title="草稿" description="录单，可修改明细" />
        <el-step title="待检" description="提交质检，明细锁定" />
        <el-step title="已入库" description="合格数量写入库存台账" />
      </el-steps>
    </el-card>
  </div>
</template>
