<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { message } from "@/utils/message";
import { saveSchedule } from "../utils/api";
import type {
  PendingOrder,
  ScheduleEntry,
  ScheduleForm as ScheduleFormType,
  ScheduleMachine
} from "../utils/types";

defineOptions({ name: "ScheduleFormDialog" });

const props = defineProps<{
  visible: boolean;
  row: ScheduleEntry | null;
  presetMachine?: string;
  presetDate?: string;
  pendingOrders: PendingOrder[];
  machines: ScheduleMachine[];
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

function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

const form = reactive<ScheduleFormType>({
  workOrderNo: "",
  machine: "",
  startDate: today(),
  endDate: today(),
  planQty: 1,
  note: ""
});

const rules = computed<FormRules>(() => ({
  workOrderNo: [
    { required: true, message: "选择要排产的工单", trigger: "change" }
  ],
  machine: [{ required: true, message: "选择机台", trigger: "change" }],
  startDate: [{ required: true, message: "选择开始日期", trigger: "change" }],
  endDate: [{ required: true, message: "选择结束日期", trigger: "change" }]
}));

const options = computed(() => {
  const list = [...props.pendingOrders];
  // 编辑时当前工单可能已经不在待排里，补进去，否则下拉是空的
  if (
    props.row &&
    !list.some(item => item.workOrderNo === props.row!.workOrderNo)
  ) {
    list.unshift({
      workOrderNo: props.row.workOrderNo,
      productName: props.row.productName,
      customer: props.row.customer,
      qty: props.row.planQty,
      finishedQty: props.row.finishedQty,
      planEnd: props.row.endDate
    });
  }
  return list;
});

const selected = computed(() =>
  options.value.find(item => item.workOrderNo === form.workOrderNo)
);

const estimatedHours = computed(() => {
  const qty = Number(form.planQty || 0);
  return Math.max(0.5, Math.round(qty * 0.03 * 2) / 2);
});

const days = computed(() => {
  if (!form.startDate || !form.endDate) return 1;
  const start = new Date(form.startDate).getTime();
  const end = new Date(form.endDate).getTime();
  return Math.max(1, Math.round((end - start) / 86400000) + 1);
});

const perDay = computed(
  () => Math.round((estimatedHours.value / days.value) * 10) / 10
);

function initForm() {
  const row = props.row;
  if (row) {
    form.id = row.id;
    form.workOrderNo = row.workOrderNo;
    form.machine = row.machine;
    form.startDate = row.startDate;
    form.endDate = row.endDate;
    form.planQty = row.planQty;
    form.note = row.note;
  } else {
    form.id = undefined;
    form.workOrderNo = "";
    form.machine = props.presetMachine || "";
    form.startDate = props.presetDate || today();
    form.endDate = props.presetDate || today();
    form.planQty = 1;
    form.note = "";
  }
}

watch(
  () => props.visible,
  val => {
    if (val) initForm();
  }
);

watch(
  () => form.workOrderNo,
  value => {
    if (!value) return;
    const order = options.value.find(item => item.workOrderNo === value);
    if (order) {
      form.planQty = Math.max(
        1,
        Number(order.qty) - Number(order.finishedQty || 0)
      );
      if (order.planEnd) form.endDate = order.planEnd;
      if (order.planEnd && form.startDate > order.planEnd) {
        form.startDate = today();
      }
    }
  }
);

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  if (form.endDate < form.startDate) {
    message("结束日期不能早于开始日期", { type: "warning" });
    return;
  }
  submitting.value = true;
  try {
    const { code, message: msg } = await saveSchedule({ ...form });
    message(msg, { type: code === 0 ? "success" : "error" });
    if (code === 0) {
      dialogVisible.value = false;
      emit("submitted");
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    :title="form.id ? '调整排程' : '新建排程'"
    width="780px"
    destroy-on-close
    append-to-body
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
      <el-row :gutter="16">
        <el-col :span="24">
          <el-form-item label="工单" prop="workOrderNo">
            <el-select
              v-model="form.workOrderNo"
              placeholder="选择要排产的工单（只列未排的）"
              filterable
              class="w-full"
            >
              <el-option
                v-for="item in options"
                :key="item.workOrderNo"
                :label="`${item.workOrderNo} · ${item.productName}（${item.qty} 件，交期 ${item.planEnd}）`"
                :value="item.workOrderNo"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="机台" prop="machine">
            <el-select
              v-model="form.machine"
              placeholder="选择机台"
              class="w-full"
            >
              <el-option
                v-for="item in machines"
                :key="item.code"
                :label="`${item.code}（日产能 ${item.capacity}h）`"
                :value="item.code"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="计划数量">
            <el-input-number
              v-model="form.planQty"
              :min="1"
              :step="10"
              controls-position="right"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="开始日期" prop="startDate">
            <el-date-picker
              v-model="form.startDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="结束日期" prop="endDate">
            <el-date-picker
              v-model="form.endDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="备注">
            <el-input
              v-model="form.note"
              type="textarea"
              :rows="2"
              placeholder="比如：首件要等程序、和另一台机共用刀具等"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-alert type="info" :closable="false" show-icon>
        <div>
          预计工时 <b>{{ estimatedHours }} h</b> · 跨 {{ days }} 天，每天约
          <b>{{ perDay }} h</b>（单机日产能 8h，超了会拦）
          <span v-if="selected" class="ml-2">
            · 交期 {{ selected.planEnd }}
          </span>
        </div>
      </el-alert>
    </el-form>

    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        保存排程
      </el-button>
    </template>
  </el-dialog>
</template>
