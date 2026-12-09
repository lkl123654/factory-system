<script setup lang="ts">
import { ref, reactive, computed, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { message } from "@/utils/message";
import { getWorkOrderList } from "@/views/mes/workorder/utils/api";
import type { WorkOrder } from "@/views/mes/workorder/utils/types";
import { saveReport } from "../utils/api";
import { NG_CODES, STOP_REASONS } from "../utils/types";
import type { ReportForm, ReportRow } from "../utils/types";

defineOptions({
  name: "ReportFormDialog"
});

const props = defineProps<{
  visible: boolean;
  row: ReportRow | null;
}>();

const emit = defineEmits<{
  "update:visible": [boolean];
  submitted: [];
}>();

const loading = ref(false);
const formRef = ref<FormInstance>();
const workOrders = ref<WorkOrder[]>([]);

const processOptions = [
  "CNC 车削",
  "CNC 铣削",
  "加工中心",
  "磨削",
  "去毛刺",
  "检验"
];

const machineOptions = [
  "CNC-01",
  "CNC-02",
  "CNC-03",
  "CNC-04",
  "TURN-01",
  "TURN-02",
  "MC-05",
  "手工"
];

const dialogVisible = computed({
  get: () => props.visible,
  set: (val: boolean) => emit("update:visible", val)
});

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 默认报工时间取当前分钟，班次按当前小时推断，减少操作工敲键盘 */
function nowDefaults(): Pick<ReportForm, "reportTime" | "shift"> {
  const now = new Date();
  const hour = now.getHours();
  return {
    reportTime: `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(
      now.getDate()
    )} ${pad2(hour)}:${pad2(now.getMinutes())}`,
    shift: hour >= 8 && hour < 16 ? "day" : hour >= 16 ? "middle" : "night"
  };
}

const defaultForm = (): ReportForm => ({
  id: undefined,
  workOrderNo: "",
  customer: "",
  productName: "",
  processName: "",
  machine: "",
  operator: "",
  shift: "day",
  reportTime: "",
  okQty: 0,
  ngQty: 0,
  ngCode: "",
  runHours: 0,
  stopMinutes: 0,
  stopReason: "",
  remark: ""
});

const form = reactive<ReportForm>(defaultForm());

const rules: FormRules = {
  workOrderNo: [{ required: true, message: "请选择工单", trigger: "change" }],
  processName: [{ required: true, message: "请选择工序", trigger: "change" }],
  machine: [{ required: true, message: "请选择机台", trigger: "change" }],
  operator: [{ required: true, message: "请填写报工人", trigger: "blur" }],
  reportTime: [{ required: true, message: "请选择报工时间", trigger: "change" }]
};

/** 实时良率预览，让操作工当场看到数据对不对 */
const previewRate = computed(() => {
  const total = Number(form.okQty || 0) + Number(form.ngQty || 0);
  if (total <= 0) return "-";
  return `${((Number(form.okQty || 0) / total) * 100).toFixed(1)}%`;
});

function onWorkOrderChange(value: string) {
  const wo = workOrders.value.find(w => w.orderNo === value);
  if (wo) {
    form.customer = wo.customer;
    form.productName = wo.productName;
    if (!form.machine && wo.machine) form.machine = wo.machine;
  }
}

function onNgQtyChange(value: number) {
  if (!Number(value)) form.ngCode = "";
}

function onStopMinutesChange(value: number) {
  if (!Number(value)) form.stopReason = "";
}

async function loadWorkOrders() {
  if (workOrders.value.length) return;
  const { data } = await getWorkOrderList({ currentPage: 1, pageSize: 200 });
  workOrders.value = data?.list ?? [];
}

function initForm() {
  Object.assign(form, defaultForm());
  if (props.row) {
    Object.assign(form, {
      id: props.row.id,
      workOrderNo: props.row.workOrderNo,
      customer: props.row.customer,
      productName: props.row.productName,
      processName: props.row.processName,
      machine: props.row.machine,
      operator: props.row.operator,
      shift: props.row.shift,
      reportTime: props.row.reportTime,
      okQty: props.row.okQty,
      ngQty: props.row.ngQty,
      ngCode: props.row.ngCode,
      runHours: props.row.runHours,
      stopMinutes: props.row.stopMinutes,
      stopReason: props.row.stopReason,
      remark: props.row.remark
    });
  } else {
    Object.assign(form, nowDefaults());
  }
  formRef.value?.clearValidate();
}

watch(
  () => props.visible,
  val => {
    if (val) {
      initForm();
      loadWorkOrders();
    }
  }
);

async function handleSubmit() {
  await formRef.value?.validate();
  if (Number(form.okQty || 0) + Number(form.ngQty || 0) <= 0) {
    message("合格数与不良数不能都为 0", { type: "warning" });
    return;
  }
  if (Number(form.ngQty || 0) > 0 && !form.ngCode) {
    message("有不良品，请选择不良代码（否则良率无法归因）", {
      type: "warning"
    });
    return;
  }
  if (Number(form.stopMinutes || 0) > 0 && !form.stopReason) {
    message("有停机时间，请选择停机原因（否则 OEE 无法归因）", {
      type: "warning"
    });
    return;
  }
  loading.value = true;
  try {
    const { code, message: msg } = await saveReport({ ...form });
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
    :title="form.id ? '编辑报工记录' : '报工登记'"
    width="900px"
    append-to-body
    destroy-on-close
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="88px">
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="工单号" prop="workOrderNo">
            <el-select
              v-model="form.workOrderNo"
              filterable
              allow-create
              default-first-option
              placeholder="选择工单"
              class="w-full!"
              @change="onWorkOrderChange"
            >
              <el-option
                v-for="wo in workOrders"
                :key="wo.orderNo"
                :label="wo.orderNo"
                :value="wo.orderNo"
              >
                <span>{{ wo.orderNo }}</span>
                <span
                  class="float-right text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]"
                >
                  {{ wo.productName }}
                </span>
              </el-option>
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="工序" prop="processName">
            <el-select
              v-model="form.processName"
              placeholder="选择工序"
              class="w-full!"
            >
              <el-option
                v-for="p in processOptions"
                :key="p"
                :label="p"
                :value="p"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="机台" prop="machine">
            <el-select
              v-model="form.machine"
              placeholder="选择机台"
              class="w-full!"
            >
              <el-option
                v-for="m in machineOptions"
                :key="m"
                :label="m"
                :value="m"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="报工人" prop="operator">
            <el-input
              v-model="form.operator"
              placeholder="操作工姓名"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="班次" prop="shift">
            <el-select v-model="form.shift" class="w-full!">
              <el-option label="白班" value="day" />
              <el-option label="中班" value="middle" />
              <el-option label="夜班" value="night" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="报工时间" prop="reportTime">
            <el-date-picker
              v-model="form.reportTime"
              type="datetime"
              value-format="YYYY-MM-DD HH:mm"
              format="YYYY-MM-DD HH:mm"
              placeholder="选择时间"
              class="w-full!"
            />
          </el-form-item>
        </el-col>

        <el-col :span="8">
          <el-form-item label="合格数" prop="okQty">
            <el-input-number
              v-model="form.okQty"
              :min="0"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="不良数" prop="ngQty">
            <el-input-number
              v-model="form.ngQty"
              :min="0"
              :controls="false"
              class="w-full!"
              @change="onNgQtyChange"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="不良代码" prop="ngCode">
            <el-select
              v-model="form.ngCode"
              :disabled="!Number(form.ngQty)"
              :placeholder="
                Number(form.ngQty) ? '必须选择不良代码' : '无不良可不填'
              "
              clearable
              class="w-full!"
            >
              <el-option v-for="c in NG_CODES" :key="c" :label="c" :value="c" />
            </el-select>
          </el-form-item>
        </el-col>

        <el-col :span="8">
          <el-form-item label="运行工时" prop="runHours">
            <el-input-number
              v-model="form.runHours"
              :min="0"
              :step="0.5"
              :controls="false"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="停机分钟" prop="stopMinutes">
            <el-input-number
              v-model="form.stopMinutes"
              :min="0"
              :controls="false"
              class="w-full!"
              @change="onStopMinutesChange"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="停机原因" prop="stopReason">
            <el-select
              v-model="form.stopReason"
              :disabled="!Number(form.stopMinutes)"
              :placeholder="
                Number(form.stopMinutes) ? '必须选择停机原因' : '无停机可不填'
              "
              clearable
              class="w-full!"
            >
              <el-option
                v-for="r in STOP_REASONS"
                :key="r"
                :label="r"
                :value="r"
              />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>

      <div class="mb-3 flex items-center gap-6 pl-1 text-sm">
        <span
          >本次良率：<b class="text-base">{{ previewRate }}</b></span
        >
        <span
          class="text-xs text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]"
        >
          报工提交后会自动回写工单的完工数量，并作为稼动率、良率的统计来源
        </span>
      </div>

      <el-form-item label="备注" prop="remark">
        <el-input
          v-model="form.remark"
          type="textarea"
          :rows="2"
          placeholder="首件送检情况、异常处理过程等"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="loading" @click="handleSubmit"
        >提交报工</el-button
      >
    </template>
  </el-dialog>
</template>
