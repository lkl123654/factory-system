<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { ElMessage } from "element-plus";
import { message } from "@/utils/message";
import { saveStockTake } from "../utils/api";
import { warehouseOptions } from "../utils/hook";
import type { StockTakeForm } from "../utils/types";

defineOptions({ name: "StockTakeFormDialog" });

const props = defineProps<{ visible: boolean }>();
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

const today = () => {
  const d = new Date();
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

function defaultForm(): StockTakeForm {
  return {
    warehouse: "",
    takeDate: today(),
    operator: "",
    remark: ""
  };
}

const form = reactive<StockTakeForm>(defaultForm());

const rules: FormRules = {
  warehouse: [
    { required: true, message: "请选择要盘点的仓库", trigger: "change" }
  ],
  takeDate: [{ required: true, message: "请选择盘点日期", trigger: "change" }],
  operator: [{ required: true, message: "请填写盘点人", trigger: "blur" }]
};

watch(
  () => props.visible,
  val => {
    if (val) Object.assign(form, defaultForm());
  }
);

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  submitting.value = true;
  try {
    const { code, message: msg } = await saveStockTake({ ...form });
    message(msg || (code === 0 ? "已生成盘点单" : "生成失败"), {
      type: code === 0 ? "success" : "error"
    });
    if (code === 0) {
      ElMessage.closeAll();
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
    title="新建盘点单"
    width="640px"
    append-to-body
    destroy-on-close
  >
    <el-alert
      type="info"
      :closable="false"
      show-icon
      class="mb-4"
      title="生成后会按当前账面数量拍一份快照，之后逐行录实盘数就行；账面再变也不影响这张单。"
    />
    <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="盘点仓库" prop="warehouse">
            <el-select
              v-model="form.warehouse"
              placeholder="选择仓库"
              class="w-full"
            >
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
          <el-form-item label="盘点日期" prop="takeDate">
            <el-date-picker
              v-model="form.takeDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="盘点人" prop="operator">
            <el-input v-model="form.operator" placeholder="谁去数的" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="备注" prop="remark">
        <el-input
          v-model="form.remark"
          type="textarea"
          :rows="2"
          placeholder="盘点范围、特殊说明"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        生成盘点单
      </el-button>
    </template>
  </el-dialog>
</template>
