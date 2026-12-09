<script setup lang="ts">
import { ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getWorkOrderDetail } from "./utils/api";
import { statusMap, priorityMap } from "./utils/hook";
import type { WorkOrder } from "./utils/types";

defineOptions({
  name: "MESWorkOrderDetail"
});

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const data = ref<WorkOrder | null>(null);
const activeTab = ref("route");

async function onFetch() {
  loading.value = true;
  try {
    const { code, data: detail } = await getWorkOrderDetail(
      Number(route.params.id)
    );
    data.value = code === 0 ? detail : null;
  } finally {
    loading.value = false;
  }
}

watch(() => route.params.id, onFetch, { immediate: true });

function goBack() {
  router.push("/mes/workorder");
}
</script>

<template>
  <div v-loading="loading" class="main-content p-4">
    <el-card shadow="never">
      <div class="mb-4 flex-bc">
        <div class="flex items-center gap-3">
          <el-button text @click="goBack">← 返回工单列表</el-button>
          <span class="text-lg font-medium">{{
            data?.orderNo ?? "工单详情"
          }}</span>
          <el-tag
            v-if="data"
            :type="(statusMap[data.status]?.type ?? 'info') as any"
            effect="plain"
          >
            {{ statusMap[data.status]?.label ?? data.status }}
          </el-tag>
          <el-tag
            v-if="data"
            :type="(priorityMap[data.priority]?.type ?? 'info') as any"
          >
            {{ priorityMap[data.priority]?.label ?? data.priority }}
          </el-tag>
        </div>
      </div>

      <el-descriptions v-if="data" border :column="3">
        <el-descriptions-item label="客户">{{
          data.customer
        }}</el-descriptions-item>
        <el-descriptions-item label="客户订单号">{{
          data.customerOrderNo
        }}</el-descriptions-item>
        <el-descriptions-item label="产品编码">{{
          data.productCode
        }}</el-descriptions-item>
        <el-descriptions-item label="产品名称">{{
          data.productName
        }}</el-descriptions-item>
        <el-descriptions-item label="图号">{{
          data.drawingNo
        }}</el-descriptions-item>
        <el-descriptions-item label="主工序机台">{{
          data.machine
        }}</el-descriptions-item>
        <el-descriptions-item label="计划数量">{{
          data.qty
        }}</el-descriptions-item>
        <el-descriptions-item label="已完工">{{
          data.finishedQty
        }}</el-descriptions-item>
        <el-descriptions-item label="不良数量">{{
          data.defectQty
        }}</el-descriptions-item>
        <el-descriptions-item label="计划开工">{{
          data.planStart
        }}</el-descriptions-item>
        <el-descriptions-item label="计划完工">{{
          data.planEnd
        }}</el-descriptions-item>
        <el-descriptions-item label="责任人">{{
          data.owner
        }}</el-descriptions-item>
        <el-descriptions-item label="实际开工">{{
          data.actualStart || "-"
        }}</el-descriptions-item>
        <el-descriptions-item label="实际完工">{{
          data.actualEnd || "-"
        }}</el-descriptions-item>
        <el-descriptions-item label="备注">{{
          data.remark || "-"
        }}</el-descriptions-item>
      </el-descriptions>
    </el-card>

    <el-card shadow="never" class="mt-4">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="工艺路线" name="route">
          <el-table
            :data="data?.routes ?? []"
            row-key="seq"
            size="default"
            border
            table-layout="auto"
          >
            <el-table-column
              prop="seq"
              label="工序号"
              width="80"
              align="center"
            />
            <el-table-column prop="name" label="工序名称" width="120" />
            <el-table-column prop="machineType" label="设备类型" width="120" />
            <el-table-column prop="machine" label="机台" width="110" />
            <el-table-column prop="programNo" label="程序号" min-width="160" />
            <el-table-column
              prop="programVersion"
              label="程序版本"
              width="100"
              align="center"
            />
            <el-table-column
              prop="hours"
              label="标准工时(h)"
              width="120"
              align="center"
            />
            <el-table-column label="是否委外" width="100" align="center">
              <template #default="{ row }">
                <el-tag v-if="row.outsourced" type="warning" effect="plain"
                  >委外</el-tag
                >
                <span v-else>自产</span>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="报工记录" name="report">
          <el-table
            :data="data?.reports ?? []"
            row-key="id"
            size="default"
            border
            table-layout="auto"
          >
            <el-table-column prop="time" label="报工时间" min-width="150" />
            <el-table-column prop="routeName" label="工序" width="110" />
            <el-table-column prop="machine" label="机台" width="110" />
            <el-table-column prop="operator" label="操作工" width="100" />
            <el-table-column
              prop="okQty"
              label="合格数"
              width="90"
              align="center"
            />
            <el-table-column
              prop="ngQty"
              label="不良数"
              width="90"
              align="center"
            />
            <el-table-column
              prop="scrapQty"
              label="报废数"
              width="90"
              align="center"
            />
            <el-table-column
              prop="hours"
              label="工时(h)"
              width="90"
              align="center"
            />
            <el-table-column prop="stopReason" label="停机原因" width="120" />
            <el-table-column
              prop="defectCode"
              label="不良代码"
              min-width="130"
            />
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-card>
  </div>
</template>
