<script setup lang="ts">
import { ref, reactive, computed, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { message } from "@/utils/message";
import { saveInspection } from "../utils/api";
import type { InspectionDoc, InspectionForm } from "../utils/types";

defineOptions({
  name: "InspectionFormDialog"
});

const props = defineProps<{
  visible: boolean;
  row: InspectionDoc | null;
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

const defaultForm = (): InspectionForm => ({
  id: undefined,
  sourceType: "incoming",
  sourceNo: "",
  materialName: "",
  spec: "",
  batchNo: "",
  qty: 1,
  sampleQty: 1,
  remark: ""
});

const form = reactive<InspectionForm>(defaultForm());

const rules: FormRules = {
  sourceNo: [{ required: true, message: "请填写来源单号", trigger: "blur" }],
  materialName: [
    { required: true, message: "请填写物料名称", trigger: "blur" }
  ],
  batchNo: [{ required: true, message: "请填写批次号", trigger: "blur" }]
};

function initForm() {
  Object.assign(form, defaultForm());
  if (props.row) {
    Object.assign(form, {
      id: props.row.id,
      sourceType: props.row.sourceType,
      sourceNo: props.row.sourceNo,
      materialName: props.row.materialName,
      spec: props.row.spec,
      batchNo: props.row.batchNo,
      qty: props.row.qty,
      sampleQty: props.row.sampleQty,
      remark: props.row.remark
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

watch(
  () => form.qty,
  val => {
    if (Number(val) > 0 && Number(form.sampleQty) > Number(val)) {
      form.sampleQty = Math.max(1, Math.floor(Number(val) * 0.1));
    }
  }
);

async function handleSubmit() {
  await formRef.value?.validate();
  if (Number(form.sampleQty) > Number(form.qty)) {
    message("抽样数不能大于检验数", { type: "error" });
    return;
  }
  loading.value = true;
  try {
    const { code, message: msg } = await saveInspection({ ...form });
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
    :title="form.id ? '编辑检验单' : '新建检验单'"
    width="820px"
    append-to-body
    destroy-on-close
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="检验类型" prop="sourceType">
            <el-select v-model="form.sourceType" class="w-full!">
              <el-option label="来料检验" value="incoming" />
              <el-option label="首件检验" value="first" />
              <el-option label="巡检" value="patrol" />
              <el-option label="成品终检" value="final" />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="来源单号" prop="sourceNo">
            <el-input
              v-model="form.sourceNo"
              placeholder="入库单号 / 工单号"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="物料名称" prop="materialName">
            <el-input
              v-model="form.materialName"
              placeholder="6061 铝板"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="规格" prop="spec">
            <el-input v-model="form.spec" placeholder="20×200×500" clearable />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="批次号" prop="batchNo">
            <el-input
              v-model="form.batchNo"
              placeholder="B20261210-01"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="检验数量" prop="qty">
            <el-input-number
              v-model="form.qty"
              :min="1"
              class="w-full!"
              :controls="false"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="抽样数量" prop="sampleQty">
            <el-input-number
              v-model="form.sampleQty"
              :min="1"
              class="w-full!"
              :controls="false"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="备注" prop="remark">
        <el-input
          v-model="form.remark"
          type="textarea"
          :rows="2"
          placeholder="检验依据、标准要求等"
        />
      </el-form-item>
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="保存后是草稿，提交后进入待检验，必须由质检员判定合格/不合格；判定结果只做质量记录，不动库存。"
      />
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="loading" @click="handleSubmit"
        >保存草稿</el-button
      >
    </template>
  </el-dialog>
</template>
