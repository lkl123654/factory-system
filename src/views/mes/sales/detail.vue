<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getSalesDetail, salesToWorkOrder } from "./utils/api";
import { salesStatusMap } from "./utils/hook";
import type { SalesOrder } from "./utils/types";
import { message } from "@/utils/message";
import { hasPerm } from "@/utils/perm";
import Back from "~icons/ep/back";
import Link from "~icons/ep/link";

defineOptions({ name: "MESSalesOrderDetail" });

const route = useRoute();
const router = useRouter();
const loading = ref(false);
const doc = ref<SalesOrder | null>(null);

async function fetchDetail() {
  loading.value = true;
  try {
    const { code, data } = await getSalesDetail(Number(route.params.id));
    if (code === 0) doc.value = data;
  } finally {
    loading.value = false;
  }
}

async function handleToWorkOrder(index: number) {
  if (!doc.value) return;
  const { code, message: msg } = await salesToWorkOrder(doc.value.id, index);
  message(msg, { type: code === 0 ? "success" : "error" });
  if (code === 0) fetchDetail();
}

function money(value: number) {
  return Number(value || 0).toLocaleString("zh-CN");
}

onMounted(fetchDetail);
</script>

<template>
  <div v-loading="loading" class="main-content">
    <el-card shadow="never" class="mb-3">
      <div class="mb-3 flex-bc">
        <div class="flex items-center gap-3">
          <el-button link :icon="Back" @click="router.push('/mes/sales')">
            返回订单列表
          </el-button>
          <span class="text-lg font-semibold">{{ doc?.orderNo }}</span>
          <el-tag v-if="doc" :type="salesStatusMap[doc.status]?.type">
            {{ salesStatusMap[doc.status]?.text }}
          </el-tag>
        </div>
        <div class="text-sm text-(--el-text-color-secondary)">
          下单 {{ doc?.orderDate }} · 交期 {{ doc?.deliveryDate }}
        </div>
      </div>

      <el-descriptions :column="3" border size="small">
        <el-descriptions-item label="客户">{{
          doc?.customer
        }}</el-descriptions-item>
        <el-descriptions-item label="联系人">
          {{ doc?.contact || "-" }}
        </el-descriptions-item>
        <el-descriptions-item label="客户单号">
          {{ doc?.customerPo || "-" }}
        </el-descriptions-item>
        <el-descriptions-item label="业务员">
          {{ doc?.salesman || "-" }}
        </el-descriptions-item>
        <el-descriptions-item label="订单数量">
          {{ doc?.totalQty }} 件
        </el-descriptions-item>
        <el-descriptions-item label="订单金额">
          {{ money(doc?.totalAmount || 0) }} 元
        </el-descriptions-item>
        <el-descriptions-item label="交货进度">
          {{ doc?.doneQty || 0 }} / {{ doc?.totalQty }}
        </el-descriptions-item>
        <el-descriptions-item label="明细项数">
          {{ doc?.items?.length || 0 }} 项
        </el-descriptions-item>
        <el-descriptions-item label="备注">
          {{ doc?.remark || "-" }}
        </el-descriptions-item>
      </el-descriptions>
    </el-card>

    <el-card shadow="never" class="mb-3">
      <template #header>
        <div class="flex-bc">
          <span>订单明细（转工单按明细逐条转）</span>
          <span class="text-xs text-(--el-text-color-secondary)">
            转单后工单会出现在「生产工单」页，交期自动带到计划完工日期
          </span>
        </div>
      </template>
      <el-table
        :data="doc?.items || []"
        table-layout="auto"
        border
        size="small"
      >
        <el-table-column type="index" label="#" width="46" align="center" />
        <el-table-column prop="productCode" label="产品编码" min-width="130" />
        <el-table-column prop="productName" label="产品名称" min-width="170" />
        <el-table-column prop="spec" label="规格" min-width="110" />
        <el-table-column prop="drawingNo" label="图号" min-width="120" />
        <el-table-column prop="material" label="材料" min-width="100" />
        <el-table-column prop="qty" label="数量" width="90" align="center" />
        <el-table-column prop="unit" label="单位" width="70" align="center" />
        <el-table-column label="单价" width="90" align="right">
          <template #default="{ row }">{{ money(row.price) }}</template>
        </el-table-column>
        <el-table-column label="金额" width="110" align="right">
          <template #default="{ row }">{{ money(row.amount) }}</template>
        </el-table-column>
        <el-table-column label="关联工单" min-width="150">
          <template #default="{ row, $index }">
            <span v-if="row.workOrderNo" class="text-[#409eff]">
              {{ row.workOrderNo }}
            </span>
            <el-button
              v-else-if="
                hasPerm('mes:sales:to-workorder') &&
                doc &&
                !['draft', 'void', 'done'].includes(doc.status)
              "
              link
              type="success"
              :icon="Link"
              @click="handleToWorkOrder($index)"
            >
              转工单
            </el-button>
            <span v-else class="text-(--el-text-color-secondary)">未转</span>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-card shadow="never">
      <template #header>关联生产工单</template>
      <el-table
        :data="doc?.related || []"
        table-layout="auto"
        border
        size="small"
      >
        <el-table-column prop="workOrderNo" label="工单号" min-width="140" />
        <el-table-column prop="productName" label="产品" min-width="170" />
        <el-table-column label="数量" width="100" align="center">
          <template #default="{ row }"
            >{{ row.finishedQty }} / {{ row.qty }}</template
          >
        </el-table-column>
        <el-table-column prop="machine" label="主工序机台" width="120" />
        <el-table-column prop="status" label="工单状态" width="110" />
      </el-table>
      <div
        v-if="!(doc?.related || []).length"
        class="py-4 text-center text-sm text-(--el-text-color-secondary)"
      >
        还没有转工单。确认订单后，在明细里点「转工单」。
      </div>
    </el-card>
  </div>
</template>
