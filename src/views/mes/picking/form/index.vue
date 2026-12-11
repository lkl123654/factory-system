<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { message } from "@/utils/message";
import { getWorkOrderList } from "@/views/mes/workorder/utils/api";
import {
  getPickingStockOptions,
  savePicking,
  submitPicking
} from "../utils/api";
import { workshopOptions } from "../utils/types";
import type { PickingForm, PickingItem, StockOption } from "../utils/types";

defineOptions({
  name: "PickingFormDialog"
});

const props = defineProps<{
  visible: boolean;
  row: any;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  "update:visible": [boolean];
  submitted: [];
}>();

const dialogVisible = computed({
  get: () => props.visible,
  set: val => emit("update:visible", val)
});

const formRef = ref<FormInstance>();
const submitting = ref(false);
const orderOptions = ref<any[]>([]);
const stockOptions = ref<StockOption[]>([]);

function today() {
  const now = new Date();
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function defaultForm(): PickingForm {
  return {
    workOrderNo: "",
    productName: "",
    workshop: workshopOptions[0]!,
    picker: "",
    pickDate: today(),
    items: [],
    remark: ""
  };
}

const form = reactive<PickingForm>(defaultForm());

const rules = computed<FormRules>(() => ({
  workOrderNo: [
    {
      required: true,
      message: "领料必须挂工单号，否则摊不到成本",
      trigger: "change"
    }
  ],
  workshop: [{ required: true, message: "请选择车间", trigger: "change" }],
  picker: [{ required: true, message: "填领料人", trigger: "blur" }],
  pickDate: [{ required: true, message: "请选择领料日期", trigger: "change" }]
}));

function optionKey(item: PickingItem) {
  return `${item.materialCode}|${item.batchNo}|${item.warehouse}`;
}

function availableOf(row: PickingItem) {
  const target = stockOptions.value.find(
    item =>
      item.materialCode === row.materialCode &&
      item.batchNo === row.batchNo &&
      item.warehouse === row.warehouse
  );
  return target?.available ?? 0;
}

function onPickStock(index: number, key: string) {
  const [materialCode, batchNo, warehouse] = String(key).split("|");
  const target = stockOptions.value.find(
    item =>
      item.materialCode === materialCode &&
      item.batchNo === batchNo &&
      item.warehouse === warehouse
  );
  const row = form.items[index]!;
  if (!target) return;
  row.materialCode = target.materialCode;
  row.materialName = target.materialName;
  row.spec = target.spec;
  row.unit = target.unit;
  row.batchNo = target.batchNo;
  row.warehouse = target.warehouse;
  row.location = target.location;
  if (row.qty > target.available) {
    row.qty = target.available;
    message(
      `「${target.materialName}」可用只有 ${target.available}${target.unit}，已按可用量改小`,
      { type: "warning" }
    );
  }
}

function addItem() {
  form.items.push({
    materialCode: "",
    materialName: "",
    spec: "",
    unit: "",
    batchNo: "",
    warehouse: "",
    location: "",
    qty: 1
  });
}

function removeItem(index: number) {
  form.items.splice(index, 1);
}

async function loadOptions() {
  const [orders, stocks] = await Promise.all([
    getWorkOrderList({ currentPage: 1, pageSize: 100 }),
    getPickingStockOptions()
  ]);
  if (orders.code === 0) {
    orderOptions.value = (orders.data.list || []).filter(
      (item: any) => !["closed", "stocked"].includes(item.status)
    );
  }
  if (stocks.code === 0) stockOptions.value = stocks.data || [];
}

function initForm() {
  Object.assign(form, defaultForm());
  formRef.value?.clearValidate();
  if (props.row) {
    Object.assign(form, {
      id: props.row.id,
      workOrderNo: props.row.workOrderNo,
      productName: props.row.productName,
      workshop: props.row.workshop,
      picker: props.row.picker,
      pickDate: props.row.pickDate,
      items: JSON.parse(JSON.stringify(props.row.items || [])),
      remark: props.row.remark
    });
  }
  loadOptions();
}

watch(
  () => props.visible,
  val => {
    if (val) initForm();
  }
);

async function handleSubmit() {
  if (props.readonly) {
    dialogVisible.value = false;
    return;
  }
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;

  if (!form.items.length) {
    message("领料单没有明细，先把要用的料选上", { type: "warning" });
    return;
  }
  const noBatch = form.items.find(item => !item.batchNo);
  if (noBatch) {
    message(
      `「${noBatch.materialName || "第 " + (form.items.indexOf(noBatch) + 1) + " 行"}」没选批次，领料必须按批次`,
      { type: "warning" }
    );
    return;
  }
  const overQty = form.items.find(item => item.qty > availableOf(item));
  if (overQty) {
    message(
      `「${overQty.materialName}」要 ${overQty.qty}，可用只有 ${availableOf(overQty)}`,
      { type: "error" }
    );
    return;
  }

  submitting.value = true;
  try {
    const {
      code,
      message: msg,
      data
    } = await savePicking({
      ...form,
      items: form.items
    });
    if (code !== 0) {
      message(msg, { type: "error" });
      return;
    }
    const next = await submitPicking(data.id);
    if (next.code === 0) {
      message("已提交，等仓库发料", { type: "success" });
    } else {
      message(`已存草稿：${next.message}`, {
        type: "warning",
        duration: 6000
      });
    }
    dialogVisible.value = false;
    emit("submitted");
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    :title="readonly ? '领料单详情' : form.id ? '编辑领料单' : '新建领料单'"
    width="1020px"
    append-to-body
    destroy-on-close
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      :disabled="readonly"
      label-width="80px"
    >
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="工单号" prop="workOrderNo">
            <el-select
              v-model="form.workOrderNo"
              filterable
              allow-create
              placeholder="选工单"
              class="w-full!"
              @change="
                (val: string) => {
                  const hit = orderOptions.find(item => item.orderNo === val);
                  if (hit) form.productName = hit.productName;
                }
              "
            >
              <el-option
                v-for="item in orderOptions"
                :key="item.orderNo"
                :label="`${item.orderNo} ${item.productName}`"
                :value="item.orderNo"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="车间" prop="workshop">
            <el-select v-model="form.workshop" class="w-full!">
              <el-option
                v-for="item in workshopOptions"
                :key="item"
                :label="item"
                :value="item"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="领料人" prop="picker">
            <el-input v-model="form.picker" placeholder="班组长姓名" />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="领料日期" prop="pickDate">
            <el-date-picker
              v-model="form.pickDate"
              type="date"
              value-format="YYYY-MM-DD"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :span="16">
          <el-form-item label="备注">
            <el-input v-model="form.remark" placeholder="急单、替代料等说明" />
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item label="领料明细">
        <div class="w-full">
          <el-table
            :data="form.items"
            size="small"
            border
            table-layout="auto"
            max-height="320"
          >
            <el-table-column label="物料批次（必选）" min-width="270">
              <template #default="{ row, $index }">
                <el-select
                  :model-value="optionKey(row as any)"
                  filterable
                  placeholder="选择物料与批次"
                  class="w-full!"
                  @change="(val: string) => onPickStock($index, val)"
                >
                  <el-option
                    v-for="item in stockOptions"
                    :key="optionKey(item as any)"
                    :label="`${item.materialCode} ${item.materialName} / ${item.batchNo}（可用 ${item.available}${item.unit}）`"
                    :value="optionKey(item as any)"
                  />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column prop="spec" label="规格" min-width="110" />
            <el-table-column label="仓库 / 库位" min-width="130">
              <template #default="{ row }">
                {{ row.warehouse || "-" }} / {{ row.location || "-" }}
              </template>
            </el-table-column>
            <el-table-column label="可用量" width="90" align="center">
              <template #default="{ row }">
                {{ availableOf(row as any) }}
              </template>
            </el-table-column>
            <el-table-column label="领料数量" width="150" align="center">
              <template #default="{ row }">
                <el-input-number
                  v-model="row.qty"
                  :min="1"
                  :max="Math.max(availableOf(row as any), 1)"
                  :step="1"
                  size="small"
                  controls-position="right"
                  class="w-27.5!"
                />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="70" align="center">
              <template #default="{ $index }">
                <el-button
                  link
                  type="danger"
                  :disabled="readonly"
                  @click="removeItem($index)"
                >
                  移除
                </el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-button
            v-if="!readonly"
            class="mt-2"
            size="small"
            @click="addItem"
          >
            + 添加领料行
          </el-button>
        </div>
      </el-form-item>

      <el-alert
        v-if="!readonly"
        type="info"
        :closable="false"
        show-icon
        title="保存后会直接提交给仓库：库存不足整单会被拦下，不会出现负库存。"
      />
    </el-form>

    <template #footer>
      <el-button @click="dialogVisible = false">
        {{ readonly ? "关闭" : "取消" }}
      </el-button>
      <el-button
        v-if="!readonly"
        type="primary"
        :loading="submitting"
        @click="handleSubmit"
      >
        {{ form.id ? "保存" : "保存并提交" }}
      </el-button>
    </template>
  </el-dialog>
</template>
