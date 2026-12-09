<script setup lang="ts">
import { ref, reactive, computed, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { message } from "@/utils/message";
import { saveUser } from "../utils/api";
import type { RoleOption, SysUser, SysUserForm } from "../utils/types";

defineOptions({
  name: "AccountFormDialog"
});

const props = defineProps<{
  visible: boolean;
  row: SysUser | null;
  roleOptions: RoleOption[];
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

const defaultForm = (): SysUserForm => ({
  id: undefined,
  username: "",
  nickname: "",
  password: "",
  phone: "",
  dept: "",
  roles: [],
  enabled: true
});

const form = reactive<SysUserForm>(defaultForm());

const isEdit = computed(() => Boolean(form.id));

const passwordRule = computed(() => ({
  validator: (_rule: unknown, value: string, callback: (e?: Error) => void) => {
    if (!value && isEdit.value) return callback();
    if (!value) return callback(new Error("请填写初始密码"));
    if (value.length < 8 || value.length > 18) {
      return callback(new Error("密码长度需 8-18 位"));
    }
    return callback();
  },
  trigger: "blur"
}));

const rules = computed<FormRules>(() => ({
  username: [
    { required: true, message: "请填写登录账号", trigger: "blur" },
    {
      pattern: /^[a-zA-Z][a-zA-Z0-9_-]{2,19}$/,
      message: "账号以字母开头，3-20 位字母数字下划线",
      trigger: "blur"
    }
  ],
  nickname: [{ required: true, message: "请填写姓名", trigger: "blur" }],
  roles: [
    {
      required: true,
      type: "array",
      min: 1,
      message: "至少选择一个角色",
      trigger: "change"
    }
  ],
  password: [passwordRule.value]
}));

function initForm() {
  Object.assign(form, defaultForm());
  if (props.row) {
    Object.assign(form, {
      id: props.row.id,
      username: props.row.username,
      nickname: props.row.nickname,
      password: "",
      phone: props.row.phone,
      dept: props.row.dept,
      roles: [...(props.row.roles || [])],
      enabled: props.row.enabled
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
  if (!isEdit.value && !form.password) {
    message("请填写初始密码", { type: "error" });
    return;
  }
  loading.value = true;
  try {
    const { code, message: msg } = await saveUser({ ...form });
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
    :title="isEdit ? '编辑账号' : '新建账号'"
    width="720px"
    append-to-body
    destroy-on-close
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="登录账号" prop="username">
            <el-input
              v-model="form.username"
              :disabled="form.username === 'admin'"
              placeholder="字母开头，3-20 位"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="姓名" prop="nickname">
            <el-input v-model="form.nickname" placeholder="李四" clearable />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item
            :label="isEdit ? '重置密码' : '初始密码'"
            prop="password"
          >
            <el-input
              v-model="form.password"
              type="password"
              show-password
              :placeholder="isEdit ? '留空表示不修改' : '8-18 位'"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="手机号" prop="phone">
            <el-input v-model="form.phone" placeholder="选填" clearable />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="部门" prop="dept">
            <el-input
              v-model="form.dept"
              placeholder="车间 / 仓库 / 质检"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="状态" prop="enabled">
            <el-switch
              v-model="form.enabled"
              active-text="启用"
              inactive-text="停用"
              inline-prompt
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="角色" prop="roles">
        <el-select
          v-model="form.roles"
          multiple
          placeholder="至少选择一个角色"
          class="w-full!"
        >
          <el-option
            v-for="item in roleOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="角色决定这个账号能看到哪些菜单、能点哪些按钮；改完角色后，对方重新登录（或刷新页面）才生效。"
      />
    </el-form>
    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="loading" @click="handleSubmit"
        >保存</el-button
      >
    </template>
  </el-dialog>
</template>
