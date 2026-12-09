<script setup lang="ts">
import { ref, reactive, computed, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { message } from "@/utils/message";
import { saveOutbound, getStockOptions } from "../utils/api";
import type {
  OutboundDoc,
  OutboundForm,
  OutboundItem,
  StockOption
} from "../utils/types";

defineOptions({
  name: "OutboundFormDialog"
});

const props = defineProps<{
  visible: boolean;
  row: OutboundDoc | null;
}>();

const emit = defineEmits<{
  "update:visible": [boolean];
  submitted: [];
}>();

const loading = ref(false);
const formRef = ref<FormInstance>();
const stockOptions = ref<StockOption[]>([]);

const dialogVisible = computed({
  get: () => props.visible,
  set: (val: boolean) => emit("update:visible", val)
});

function today() {
  return new Date().toISOString().slice(0, 10);
}

function emptyItem(): OutboundItem {
  return {
    materialCode: "",
    materialName: "",
    spec: "",
    unit: "件",
    batchNo: "",
    location: "",
    qty: 1,
    price: 0,
    amount: 0
  };
}

const defaultForm = (): OutboundForm => ({
  id: undefined,
  type: "issue",
  sourceNo: "",
  warehouse: "原材料库 A",
  receiver: "",
  dept: "",
  docDate: today(),
  remark: "",
  items: [emptyItem()]
});

const form = reactive<OutboundForm>(defaultForm());

const rules: FormRules = {
  warehouse: [{ required: true, message: "请填写仓库", trigger: "blur" }],
  dept: [{ required: true, message: "请填写领用部门", trigger: "blur" }],
  receiver: [{ required: true, message: "请填写收货人", trigger: "blur" }],
  docDate: [{ required: true, message: "请选择单据日期", trigger: "change" }]
};

const totalQty = computed(() =>
  form.items.reduce((sum, it) => sum + Number(it.qty || 0), 0)
);

const totalAmount = computed(() =>
  form.items.reduce(
    (sum, it) => sum + Number(it.qty || 0) * Number(it.price || 0),
    0
  )
);

function calcRow(row: OutboundItem) {
  row.qty = Number(row.qty) || 0;
  row.price = Number(row.price) || 0;
  row.amount = Number((row.qty * row.price).toFixed(2));
}

async function loadStockOptions() {
  try {
    const { data } = await getStockOptions(form.warehouse);
    stockOptions.value = data ?? [];
  } catch {
    stockOptions.value = [];
  }
}

/** 选中批次后自动带出物料信息与可用量，避免手填错批次 */
function onPickStock(row: OutboundItem, value: string) {
  const hit = stockOptions.value.find(item => item.value === value);
  if (!hit) return;
  row.materialCode = hit.materialCode;
  row.materialName = hit.materialName;
  row.spec = hit.spec;
  row.unit = hit.unit;
  row.batchNo = hit.batchNo;
  row.location = hit.location;
  if (Number(row.qty) > hit.available) {
    row.qty = hit.available;
    message(`该批次可用只有 ${hit.available}${hit.unit}，已自动改小`, {
      type: "warning"
    });
  }
  calcRow(row);
}

function availableOf(row: OutboundItem) {
  const hit = stockOptions.value.find(
    item =>
      item.materialCode === row.materialCode && item.batchNo === row.batchNo
  );
  return hit?.available ?? null;
}

function addRow() {
  form.items.push(emptyItem());
}

function removeRow(index: number) {
  if (form.items.length === 1) {
    message("至少保留一行明细", { type: "warning" });
    return;
  }
  form.items.splice(index, 1);
}

function initForm() {
  Object.assign(form, defaultForm());
  if (props.row) {
    Object.assign(form, {
      id: props.row.id,
      type: props.row.type,
      sourceNo: props.row.sourceNo,
      warehouse: props.row.warehouse,
      receiver: props.row.receiver,
      dept: props.row.dept,
      docDate: props.row.docDate,
      remark: props.row.remark,
      items: JSON.parse(JSON.stringify(props.row.items)) as OutboundItem[]
    });
  }
  formRef.value?.clearValidate();
  loadStockOptions();
}

watch(
  () => props.visible,
  val => {
    if (val) initForm();
  }
);

watch(
  () => form.warehouse,
  () => {
    if (props.visible) loadStockOptions();
  }
);

async function handleSubmit() {
  await formRef.value?.validate();
  const badRow = form.items.findIndex(it => !it.batchNo);
  if (badRow > -1) {
    message(`第 ${badRow + 1} 行没有选批次：出库必须按批次出，否则追溯断链`, {
      type: "error"
    });
    return;
  }
  const overRow = form.items.findIndex(it => {
    const available = availableOf(it);
    return available !== null && Number(it.qty) > available;
  });
  if (overRow > -1) {
    const it = form.items[overRow]!;
    message(
      `第 ${overRow + 1} 行超过可用库存：${it.materialName} 需要 ${
        it.qty
      }，可用 ${availableOf(it)}`,
      { type: "error" }
    );
    return;
  }
  loading.value = true;
  try {
    const { code, message: msg } = await saveOutbound({
      ...form,
      items: [...form.items]
    });
    if (code === 0) {
      message(msg, { type: "success" });
      dialogVisible.value = false;
      emit("submitted");
    } else {
      message(msg, { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    :title="form.id ? '编辑出库单' : '新建出库单'"
    width="1080px"
    append-to-body
    destroy-on-close
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="出库类型" prop="type">
            <el-select v-model="form.type" class="w-full!">
              <el-option label="生产领料" value="issue" />
              <el-option label="销售发货" value="sale" />
              <el-option label="报废出库" value="scrap" />
              <el-option label="调拨出库" value="transfer" />
              <el-option label="退货出库" value="return" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="来源单号" prop="sourceNo">
            <el-input
              v-model="form.sourceNo"
              placeholder="工单号 / 销售单号"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="单据日期" prop="docDate">
            <el-date-picker
              v-model="form.docDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="仓库" prop="warehouse">
            <el-select v-model="form.warehouse" class="w-full!">
              <el-option label="原材料库 A" value="原材料库 A" />
              <el-option label="半成品库 B" value="半成品库 B" />
              <el-option label="成品库 C" value="成品库 C" />
              <el-option label="刀具库 D" value="刀具库 D" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="领用部门" prop="dept">
            <el-input
              v-model="form.dept"
              placeholder="机加工一车间"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="收货人" prop="receiver">
            <el-input v-model="form.receiver" placeholder="领料人" clearable />
          </el-form-item>
        </el-col>
      </el-row>

      <div class="mb-2 flex-bc">
        <span class="text-sm font-medium">出库明细（按批次出库）</span>
        <el-button type="primary" plain size="small" @click="addRow"
          >添加明细行</el-button
        >
      </div>

      <el-table :data="form.items" border size="small" max-height="320">
        <el-table-column label="选择批次(必填)" width="300">
          <template #default="{ row }">
            <el-select
              :model-value="
                row.materialCode && row.batchNo
                  ? `${row.materialCode}|${row.batchNo}`
                  : undefined
              "
              filterable
              placeholder="按物料+批次选"
              class="w-full!"
              @update:model-value="val => onPickStock(row as any, String(val))"
            >
              <el-option
                v-for="opt in stockOptions"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="规格" width="120">
          <template #default="{ row }">
            <el-input v-model="row.spec" placeholder="规格" />
          </template>
        </el-table-column>
        <el-table-column label="可用量" width="90" align="center">
          <template #default="{ row }">
            <span
              :class="availableOf(row as any) === null ? 'text-gray-400' : ''"
            >
              {{ availableOf(row as any) ?? "-" }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="数量" width="110">
          <template #default="{ row }">
            <el-input-number
              v-model="row.qty"
              :min="1"
              :controls="false"
              class="w-full!"
              @change="calcRow(row as any)"
            />
          </template>
        </el-table-column>
        <el-table-column label="单位" width="70">
          <template #default="{ row }">
            <el-input v-model="row.unit" />
          </template>
        </el-table-column>
        <el-table-column label="单价" width="110">
          <template #default="{ row }">
            <el-input-number
              v-model="row.price"
              :min="0"
              :controls="false"
              class="w-full!"
              @change="calcRow(row as any)"
            />
          </template>
        </el-table-column>
        <el-table-column label="金额" width="100" align="right">
          <template #default="{ row }">{{
            Number(row.amount).toFixed(2)
          }}</template>
        </el-table-column>
        <el-table-column label="库位" width="110">
          <template #default="{ row }">
            <el-input v-model="row.location" placeholder="A-01-01" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="70" align="center" fixed="right">
          <template #default="{ $index }">
            <el-button link type="danger" @click="removeRow($index)"
              >删除</el-button
            >
          </template>
        </el-table-column>
      </el-table>

      <div class="mt-3 flex items-center justify-end gap-6 text-sm">
        <span
          >合计数量：<b>{{ totalQty }}</b></span
        >
        <span
          >合计金额：<b>{{ totalAmount.toFixed(2) }}</b> 元</span
        >
      </div>

      <el-form-item label="备注" prop="remark" class="mt-3">
        <el-input
          v-model="form.remark"
          type="textarea"
          :rows="2"
          placeholder="领料用途、发运信息等"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="loading" @click="handleSubmit"
        >保存草稿</el-button
      >
    </template>
  </el-dialog>
</template>
