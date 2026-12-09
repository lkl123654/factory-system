<script setup lang="ts">
import { ref, reactive, computed, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { message } from "@/utils/message";
import { saveWorkOrder } from "../utils/api";
import type { WorkOrder, WorkOrderForm, WorkOrderRoute } from "../utils/types";

defineOptions({
  name: "WorkOrderFormDialog"
});

const props = defineProps<{
  visible: boolean;
  row: WorkOrder | null;
}>();

const emit = defineEmits<{
  "update:visible": [boolean];
  submitted: [];
}>();

/** 已有报工的工单不允许改计划数量，否则会出现「已完工数 > 计划数」的脏数据 */
const finishedQty = computed(() => Number(props.row?.finishedQty || 0));
const qtyLocked = computed(() => finishedQty.value > 0);

/** 常用 CNC 工序与设备类型，输入框也允许自由填写 */
const processOptions = [
  "下料",
  "CNC 车削",
  "CNC 铣削",
  "加工中心",
  "磨削",
  "去毛刺",
  "热处理",
  "阳极氧化",
  "镀镍",
  "检验"
];
const machineTypeOptions = [
  "数控车",
  "加工中心",
  "磨床",
  "锯床",
  "冲床",
  "手工",
  "外协"
];

const loading = ref(false);
const formRef = ref<FormInstance>();

const dialogVisible = computed({
  get: () => props.visible,
  set: (val: boolean) => emit("update:visible", val)
});

const defaultForm = (): WorkOrderForm => ({
  id: undefined,
  customerOrderNo: "",
  customer: "",
  productCode: "",
  productName: "",
  drawingNo: "",
  qty: 100,
  priority: "normal",
  planStart: "",
  planEnd: "",
  machine: "",
  owner: "",
  remark: "",
  routes: []
});

const form = reactive<WorkOrderForm>(defaultForm());

const rules: FormRules = {
  customer: [{ required: true, message: "请填写客户名称", trigger: "blur" }],
  productName: [{ required: true, message: "请填写产品名称", trigger: "blur" }],
  qty: [{ required: true, message: "请填写计划数量", trigger: "blur" }],
  planStart: [
    { required: true, message: "请选择计划开工日", trigger: "change" }
  ],
  planEnd: [{ required: true, message: "请选择计划完工日", trigger: "change" }],
  routes: [
    {
      validator: (_rule: any, value: WorkOrderRoute[], callback: any) => {
        if (!value || value.length === 0) {
          callback(new Error("请至少添加一道工序"));
          return;
        }
        const bad = value.findIndex(r => !r.name || !r.machine);
        if (bad > -1) {
          callback(new Error(`第 ${bad + 1} 道工序还没填工序名称或机台`));
          return;
        }
        callback();
      },
      trigger: "blur"
    }
  ]
};

function addRoute() {
  form.routes.push({
    seq: form.routes.length + 1,
    name: "",
    machineType: "加工中心",
    machine: "",
    programNo: "",
    programVersion: "",
    hours: 1,
    outsourced: false
  });
}

function removeRoute(index: number) {
  form.routes.splice(index, 1);
  form.routes.forEach((r, i) => (r.seq = i + 1));
}

function initForm() {
  Object.assign(form, defaultForm());
  if (props.row) {
    Object.assign(form, {
      id: props.row.id,
      customerOrderNo: props.row.customerOrderNo,
      customer: props.row.customer,
      productCode: props.row.productCode,
      productName: props.row.productName,
      drawingNo: props.row.drawingNo,
      qty: props.row.qty,
      priority: props.row.priority,
      planStart: props.row.planStart,
      planEnd: props.row.planEnd,
      machine: props.row.machine,
      owner: props.row.owner,
      remark: props.row.remark,
      routes: props.row.routes?.length
        ? props.row.routes.map(r => ({ ...r }))
        : []
    });
  }
  formRef.value?.clearValidate();
}

watch(
  () => props.visible,
  val => {
    if (val) initForm();
  }
);

async function handleSubmit() {
  await formRef.value?.validate();
  loading.value = true;
  try {
    const { code, message: msg } = await saveWorkOrder({ ...form });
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
    :title="form.id ? '编辑工单' : '新建工单'"
    width="1060px"
    append-to-body
    destroy-on-close
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-width="110px"
      class="max-h-[62vh] overflow-y-auto pr-3"
    >
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="客户订单号" prop="customerOrderNo">
            <el-input
              v-model="form.customerOrderNo"
              placeholder="销售订单号"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="客户" prop="customer">
            <el-input
              v-model="form.customer"
              placeholder="客户名称"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="产品编码" prop="productCode">
            <el-input
              v-model="form.productCode"
              placeholder="如 AL6061-1024"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="产品名称" prop="productName">
            <el-input
              v-model="form.productName"
              placeholder="零件名称"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="图号" prop="drawingNo">
            <el-input
              v-model="form.drawingNo"
              placeholder="图纸编号"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="计划数量" prop="qty">
            <el-input-number
              v-model="form.qty"
              :min="1"
              :step="10"
              :disabled="qtyLocked"
              class="w-full!"
            />
            <div
              v-if="qtyLocked"
              class="mt-1 text-xs text-(--el-color-warning)"
            >
              已报工
              {{ finishedQty }}
              件，计划数量不能小于已完工数，如需调整请先处理报工记录
            </div>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="优先级" prop="priority">
            <el-select v-model="form.priority" class="w-full!">
              <el-option label="紧急" value="high" />
              <el-option label="普通" value="normal" />
              <el-option label="低" value="low" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="责任人" prop="owner">
            <el-input
              v-model="form.owner"
              placeholder="计划员 / 生产主管"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="计划开工" prop="planStart">
            <el-date-picker
              v-model="form.planStart"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="计划完工" prop="planEnd">
            <el-date-picker
              v-model="form.planEnd"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="主工序机台" prop="machine">
            <el-input
              v-model="form.machine"
              placeholder="如 CNC-01"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="工艺路线" prop="routes">
            <div class="w-full">
              <div class="mb-2 flex-bc">
                <span
                  class="text-xs text-[rgba(42,46,54,0.6)] dark:text-[rgba(220,220,242,0.6)]"
                >
                  工序顺序即加工顺序；机台与程序版本是车间报工的依据
                </span>
                <el-button type="primary" link @click="addRoute"
                  >添加工序</el-button
                >
              </div>
              <el-table
                :data="form.routes"
                border
                size="small"
                table-layout="auto"
                max-height="240"
              >
                <el-table-column label="序" width="46" align="center">
                  <template #default="{ row }">{{ row.seq }}</template>
                </el-table-column>
                <el-table-column label="工序名称" min-width="130">
                  <template #default="{ row }">
                    <el-select
                      v-model="row.name"
                      filterable
                      allow-create
                      default-first-option
                      placeholder="选择或输入"
                      size="small"
                    >
                      <el-option
                        v-for="p in processOptions"
                        :key="p"
                        :label="p"
                        :value="p"
                      />
                    </el-select>
                  </template>
                </el-table-column>
                <el-table-column label="设备类型" min-width="104">
                  <template #default="{ row }">
                    <el-select v-model="row.machineType" size="small">
                      <el-option
                        v-for="t in machineTypeOptions"
                        :key="t"
                        :label="t"
                        :value="t"
                      />
                    </el-select>
                  </template>
                </el-table-column>
                <el-table-column label="机台" min-width="95">
                  <template #default="{ row }">
                    <el-input
                      v-model="row.machine"
                      size="small"
                      placeholder="CNC-01"
                    />
                  </template>
                </el-table-column>
                <el-table-column label="程序号" min-width="122">
                  <template #default="{ row }">
                    <el-input
                      v-model="row.programNo"
                      size="small"
                      placeholder="TURN-AL6061"
                    />
                  </template>
                </el-table-column>
                <el-table-column label="版本" width="90">
                  <template #default="{ row }">
                    <el-input
                      v-model="row.programVersion"
                      size="small"
                      placeholder="V1.0"
                    />
                  </template>
                </el-table-column>
                <el-table-column label="工时(h)" width="105" align="center">
                  <template #default="{ row }">
                    <el-input-number
                      v-model="row.hours"
                      :min="0"
                      :precision="1"
                      :step="0.5"
                      size="small"
                      controls-position="right"
                      class="w-full!"
                    />
                  </template>
                </el-table-column>
                <el-table-column label="委外" width="64" align="center">
                  <template #default="{ row }">
                    <el-switch v-model="row.outsourced" size="small" />
                  </template>
                </el-table-column>
                <el-table-column label="操作" width="66" align="center">
                  <template #default="{ $index }">
                    <el-button
                      type="danger"
                      link
                      size="small"
                      @click="removeRoute($index)"
                    >
                      删除
                    </el-button>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="备注" prop="remark">
            <el-input
              v-model="form.remark"
              type="textarea"
              :rows="3"
              placeholder="特殊要求、来料情况、包装方式等"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="工单数量与状态不可手工修改：完工数量由车间报工累计回写，状态由后端状态机推进。"
      />
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="loading" @click="handleSubmit"
        >确定</el-button
      >
    </template>
  </el-dialog>
</template>
