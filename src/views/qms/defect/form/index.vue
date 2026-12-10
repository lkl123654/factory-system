<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { message } from "@/utils/message";
import { saveDefect } from "./../utils/api";
import type { DefectForm } from "./../utils/types";
import { defectCodeOptions, warehouseOptions } from "./../utils/hook";

defineOptions({ name: "DefectFormDialog" });

const props = defineProps<{ visible: boolean; row: any }>();
const emit = defineEmits<{
  "update:visible": [boolean];
  submitted: [];
}>();

const formRef = ref<FormInstance>();
const submitting = ref(false);

const sourceTypeOptions = [
  { value: "inspection", label: "检验单" },
  { value: "report", label: "报工记录" }
];

const unitOptions = ["件", "张", "支", "套", "个", "盒", "桶"];

function defaultForm(): DefectForm {
  return {
    sourceType: "inspection",
    sourceNo: "",
    materialCode: "",
    materialName: "",
    spec: "",
    batchNo: "",
    warehouse: "原材料库 A",
    qty: 1,
    unit: "件",
    defectCode: "",
    defectDesc: "",
    remark: ""
  };
}

const form = reactive<DefectForm>(defaultForm());

const dialogVisible = computed({
  get: () => props.visible,
  set: (val: boolean) => emit("update:visible", val)
});

const rules = computed<FormRules>(() => ({
  materialCode: [{ required: true, message: "请填物料编码", trigger: "blur" }],
  materialName: [{ required: true, message: "请填物料名称", trigger: "blur" }],
  batchNo: [
    { required: true, message: "不良必须挂批次，否则追溯断链", trigger: "blur" }
  ],
  qty: [
    {
      validator: (_rule, value, callback) => {
        if (!Number(value) || Number(value) <= 0) {
          callback(new Error("不良数量必须大于 0"));
          return;
        }
        callback();
      },
      trigger: "blur"
    }
  ],
  defectCode: [
    {
      required: true,
      message: "必须选择不良代码，否则质量归因断了",
      trigger: "change"
    }
  ]
}));

function initForm() {
  Object.assign(form, defaultForm());
  formRef.value?.clearValidate();
  if (props.row) {
    Object.assign(form, {
      id: props.row.id,
      sourceType: props.row.sourceType || "inspection",
      sourceNo: props.row.sourceNo || "",
      materialCode: props.row.materialCode,
      materialName: props.row.materialName,
      spec: props.row.spec || "",
      batchNo: props.row.batchNo,
      warehouse: props.row.warehouse,
      qty: props.row.qty,
      unit: props.row.unit,
      defectCode: props.row.defectCode,
      defectDesc: props.row.defectDesc || "",
      remark: props.row.remark || ""
    });
  }
}

watch(
  () => props.visible,
  val => {
    if (val) initForm();
  }
);

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  submitting.value = true;
  try {
    const { code, message: msg } = await saveDefect({ ...form });
    message(msg || (code === 0 ? "保存成功" : "保存失败"), {
      type: code === 0 ? "success" : "error"
    });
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
    :title="row ? '编辑不良单' : '新建不良单'"
    width="820px"
    append-to-body
    destroy-on-close
  >
    <el-alert
      type="info"
      :closable="false"
      show-icon
      class="mb-4"
      title="不良单只做质量记录与处理方式；只有「报废」会扣库存，其余处理方式不动账。"
    />
    <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="来源类型">
            <el-select v-model="form.sourceType" class="w-full">
              <el-option
                v-for="item in sourceTypeOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="来源单号">
            <el-input
              v-model="form.sourceNo"
              placeholder="如 QC2026120101 / RP2026120101"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="物料编码" prop="materialCode">
            <el-input
              v-model="form.materialCode"
              placeholder="如 M-AL-6061-20"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="物料名称" prop="materialName">
            <el-input v-model="form.materialName" placeholder="如 6061 铝板" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="规格">
            <el-input v-model="form.spec" placeholder="如 20×200×500" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="批次号" prop="batchNo">
            <el-input v-model="form.batchNo" placeholder="如 B20261201-01" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="仓库">
            <el-select v-model="form.warehouse" class="w-full">
              <el-option
                v-for="item in warehouseOptions"
                :key="item"
                :label="item"
                :value="item"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="不良数量" prop="qty">
            <el-input-number v-model="form.qty" :min="1" class="w-full!" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="单位">
            <el-select v-model="form.unit" class="w-full">
              <el-option
                v-for="item in unitOptions"
                :key="item"
                :label="item"
                :value="item"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="不良代码" prop="defectCode">
            <el-select
              v-model="form.defectCode"
              placeholder="选择不良原因"
              class="w-full"
            >
              <el-option
                v-for="item in defectCodeOptions"
                :key="item"
                :label="item"
                :value="item"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="不良描述">
            <el-input
              v-model="form.defectDesc"
              type="textarea"
              :rows="2"
              placeholder="具体位置、数量分布、发现环节"
            />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item label="备注">
            <el-input
              v-model="form.remark"
              type="textarea"
              :rows="2"
              placeholder="返工方案、让步条件、客户沟通结论等"
            />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        保存
      </el-button>
    </template>
  </el-dialog>
</template>
