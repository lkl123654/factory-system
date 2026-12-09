<script setup lang="ts">
import { ref, reactive, computed, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { message } from "@/utils/message";
import { saveInbound } from "../utils/api";
import type { InboundDoc, InboundForm, InboundItem } from "../utils/types";

defineOptions({
  name: "InboundFormDialog"
});

const props = defineProps<{
  visible: boolean;
  row: InboundDoc | null;
}>();

const emit = defineEmits<{
  "update:visible": [boolean];
  submitted: [];
}>();

const loading = ref(false);
const formRef = ref<FormInstance>();

const dialogVisible = computed({
  get: () => props.visible,
  set: (val: boolean) => emit("update:visible", val)
});

function emptyItem(): InboundItem {
  return {
    materialCode: "",
    materialName: "",
    spec: "",
    unit: "件",
    batchNo: "",
    qty: 1,
    okQty: 0,
    pendingQty: 0,
    ngQty: 0,
    price: 0,
    amount: 0,
    location: ""
  };
}

const defaultForm = (): InboundForm => ({
  id: undefined,
  type: "purchase",
  sourceNo: "",
  warehouse: "",
  partner: "",
  handler: "",
  docDate: "",
  remark: "",
  items: [emptyItem()]
});

const form = reactive<InboundForm>(defaultForm());

const rules: FormRules = {
  warehouse: [{ required: true, message: "请填写仓库", trigger: "blur" }],
  docDate: [{ required: true, message: "请选择单据日期", trigger: "change" }],
  partner: [{ required: true, message: "请填写往来单位", trigger: "blur" }]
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

function calcRow(row: InboundItem) {
  row.qty = Number(row.qty) || 0;
  row.price = Number(row.price) || 0;
  row.amount = Number((row.qty * row.price).toFixed(2));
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
      partner: props.row.partner,
      handler: props.row.handler,
      docDate: props.row.docDate,
      remark: props.row.remark,
      items: JSON.parse(JSON.stringify(props.row.items)) as InboundItem[]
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
  const badRow = form.items.findIndex(it => !it.batchNo);
  if (badRow > -1) {
    message(`第 ${badRow + 1} 行明细缺少批次号：入库必须可追溯到批次`, {
      type: "error"
    });
    return;
  }
  loading.value = true;
  try {
    const { code, message: msg } = await saveInbound({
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
    :title="form.id ? '编辑入库单' : '新建入库单'"
    width="1040px"
    append-to-body
    destroy-on-close
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="入库类型" prop="type">
            <el-select v-model="form.type" class="w-full!">
              <el-option label="采购入库" value="purchase" />
              <el-option label="完工入库" value="finished" />
              <el-option label="委外回厂" value="outsource" />
              <el-option label="退货入库" value="return" />
              <el-option label="盘盈入库" value="gain" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="来源单号" prop="sourceNo">
            <el-input
              v-model="form.sourceNo"
              placeholder="采购单 / 工单 / 委外单号"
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
            <el-input
              v-model="form.warehouse"
              placeholder="原材料库 A"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="往来单位" prop="partner">
            <el-input
              v-model="form.partner"
              placeholder="供应商 / 内部生产"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="经办人" prop="handler">
            <el-input v-model="form.handler" placeholder="仓管员" clearable />
          </el-form-item>
        </el-col>
      </el-row>

      <div class="mb-2 flex-bc">
        <span class="text-sm font-medium">入库明细</span>
        <el-button type="primary" plain size="small" @click="addRow"
          >添加明细行</el-button
        >
      </div>

      <el-table :data="form.items" border size="small" max-height="320">
        <el-table-column label="物料编码" width="150">
          <template #default="{ row }">
            <el-input v-model="row.materialCode" placeholder="编码" />
          </template>
        </el-table-column>
        <el-table-column label="物料名称" width="150">
          <template #default="{ row }">
            <el-input v-model="row.materialName" placeholder="名称" />
          </template>
        </el-table-column>
        <el-table-column label="规格" width="130">
          <template #default="{ row }">
            <el-input v-model="row.spec" placeholder="规格型号" />
          </template>
        </el-table-column>
        <el-table-column label="批次号(必填)" width="180">
          <template #default="{ row }">
            <el-input v-model="row.batchNo" placeholder="B20261210-01" />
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
        <el-table-column label="单位" width="80">
          <template #default="{ row }">
            <el-input v-model="row.unit" />
          </template>
        </el-table-column>
        <el-table-column label="单价" width="120">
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
        <el-table-column label="金额" width="110" align="right">
          <template #default="{ row }">{{
            Number(row.amount).toFixed(2)
          }}</template>
        </el-table-column>
        <el-table-column label="库位" width="120">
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
          placeholder="来料情况、随货质量证明等"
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
