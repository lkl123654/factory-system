<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { message } from "@/utils/message";
import { getWorkOrderList } from "@/views/mes/workorder/utils/api";
import { saveShift, submitShift } from "../utils/api";
import { shiftOptions, workshopOptions } from "../utils/types";
import type { ShiftForm, ShiftOrder } from "../utils/types";

defineOptions({
  name: "ShiftFormDialog"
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

function defaultForm(): ShiftForm {
  const today = new Date();
  const pad = (v: number) => String(v).padStart(2, "0");
  const hour = today.getHours();
  const shiftKey: ShiftForm["shiftKey"] =
    hour >= 16 ? "middle" : hour >= 8 ? "day" : "night";
  return {
    handoverDate: `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`,
    shiftKey,
    workshop: workshopOptions[0]!,
    giver: "",
    taker: "",
    okQty: 0,
    ngQty: 0,
    orders: [],
    machineIssues: "",
    todo: "",
    remark: ""
  };
}

const form = reactive<ShiftForm>(defaultForm());

const rules = computed<FormRules>(() => ({
  handoverDate: [
    { required: true, message: "请选择交接日期", trigger: "change" }
  ],
  shiftKey: [{ required: true, message: "请选择班次", trigger: "change" }],
  workshop: [{ required: true, message: "请选择车间", trigger: "change" }],
  giver: [{ required: true, message: "填交班人", trigger: "blur" }],
  taker: [
    {
      required: true,
      message: "填接班人，不填这张单没人签收",
      trigger: "blur"
    },
    {
      validator: (_rule, value, callback) => {
        if (value && value === form.giver) {
          callback(new Error("交班人和接班人是同一个人，换个人签"));
          return;
        }
        callback();
      },
      trigger: "blur"
    }
  ]
}));

function initForm() {
  Object.assign(form, defaultForm());
  formRef.value?.clearValidate();
  if (props.row) {
    Object.assign(form, {
      id: props.row.id,
      handoverDate: props.row.handoverDate,
      shiftKey: props.row.shiftKey,
      workshop: props.row.workshop,
      giver: props.row.giver,
      taker: props.row.taker,
      okQty: props.row.okQty,
      ngQty: props.row.ngQty,
      orders: JSON.parse(JSON.stringify(props.row.orders || [])),
      machineIssues: props.row.machineIssues,
      todo: props.row.todo,
      remark: props.row.remark
    });
  }
  if (!orderOptions.value.length) loadOrders();
}

async function loadOrders() {
  const { code, data } = await getWorkOrderList({
    currentPage: 1,
    pageSize: 100
  });
  if (code === 0) {
    orderOptions.value = (data.list || []).filter((item: any) =>
      ["issued", "dispatched", "producing"].includes(item.status)
    );
  }
}

watch(
  () => props.visible,
  val => {
    if (val) initForm();
  }
);

function addOrder() {
  const target = orderOptions.value[0];
  form.orders.push({
    orderNo: target?.orderNo || "",
    productName: target?.productName || "",
    finished: target?.finishedQty || 0,
    qty: target?.qty || 0,
    machine: target?.machine || ""
  } as ShiftOrder);
}

function onPickOrder(index: number) {
  const row = form.orders[index]!;
  const target = orderOptions.value.find(item => item.orderNo === row.orderNo);
  if (target) {
    row.productName = target.productName;
    row.finished = target.finishedQty;
    row.qty = target.qty;
    row.machine = target.machine;
  }
}

function removeOrder(index: number) {
  form.orders.splice(index, 1);
}

async function handleSubmit() {
  if (props.readonly) {
    dialogVisible.value = false;
    return;
  }
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    const {
      code,
      message: msg,
      data
    } = await saveShift({
      ...form,
      orders: form.orders.filter(item => item.orderNo)
    });
    if (code !== 0) {
      message(msg, { type: "error" });
      return;
    }
    // 新建后直接交班，符合车间习惯：填完就签
    if (!form.id) {
      const next = await submitShift(data.id);
      if (next.code === 0) {
        message("已保存并交班", { type: "success" });
      } else {
        message(`已保存草稿：${next.message}`, {
          type: "warning",
          duration: 6000
        });
      }
    } else {
      message(msg, { type: "success" });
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
    :title="readonly ? '交接单详情' : form.id ? '编辑交接单' : '新建交接单'"
    width="900px"
    append-to-body
    destroy-on-close
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      :disabled="readonly"
      label-width="86px"
    >
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="交接日期" prop="handoverDate">
            <el-date-picker
              v-model="form.handoverDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="班次" prop="shiftKey">
            <el-select v-model="form.shiftKey" class="w-full!">
              <el-option
                v-for="item in shiftOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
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
          <el-form-item label="交班人" prop="giver">
            <el-input v-model="form.giver" placeholder="本班负责人" />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="接班人" prop="taker">
            <el-input v-model="form.taker" placeholder="下一班负责人" />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="本班产量">
            <div class="flex items-center gap-2">
              <el-input-number
                v-model="form.okQty"
                :min="0"
                :step="1"
                controls-position="right"
                class="w-27.5!"
              />
              <span class="text-xs text-(--el-text-color-secondary)">
                合格
              </span>
              <el-input-number
                v-model="form.ngQty"
                :min="0"
                :step="1"
                controls-position="right"
                class="w-27.5!"
              />
              <span class="text-xs text-(--el-text-color-secondary)">
                不良
              </span>
            </div>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="备注">
            <el-input
              v-model="form.remark"
              placeholder="安全、5S、客户催单等"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item label="在制工单">
        <div class="w-full">
          <el-table :data="form.orders" size="small" border table-layout="auto">
            <el-table-column label="工单号" min-width="170">
              <template #default="{ row, $index }">
                <el-select
                  v-model="row.orderNo"
                  filterable
                  allow-create
                  placeholder="选择机上工单"
                  class="w-full!"
                  @change="onPickOrder($index)"
                >
                  <el-option
                    v-for="item in orderOptions"
                    :key="item.orderNo"
                    :label="`${item.orderNo} ${item.productName}`"
                    :value="item.orderNo"
                  />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column prop="productName" label="产品" min-width="150" />
            <el-table-column label="完工 / 计划" min-width="110" align="center">
              <template #default="{ row }">
                {{ row.finished }} / {{ row.qty }}
              </template>
            </el-table-column>
            <el-table-column prop="machine" label="机台" min-width="100" />
            <el-table-column label="操作" width="80" align="center">
              <template #default="{ $index }">
                <el-button
                  link
                  type="danger"
                  :disabled="readonly"
                  @click="removeOrder($index)"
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
            @click="addOrder"
          >
            + 添加机上工单
          </el-button>
        </div>
      </el-form-item>

      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="设备异常">
            <el-input
              v-model="form.machineIssues"
              type="textarea"
              :rows="2"
              placeholder="例如 CNC-02 主轴异响，已报设备部"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="待办事项">
            <el-input
              v-model="form.todo"
              type="textarea"
              :rows="2"
              placeholder="下一班要接着做的事"
            />
          </el-form-item>
        </el-col>
      </el-row>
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
        {{ form.id ? "保存" : "保存并交班" }}
      </el-button>
    </template>
  </el-dialog>
</template>
