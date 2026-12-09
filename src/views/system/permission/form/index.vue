<script setup lang="ts">
import { ref, reactive, computed, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { message } from "@/utils/message";
import { saveRole, getPermissionCatalog } from "../utils/api";
import type { PermGroup, SysRole, SysRoleForm } from "../utils/types";

defineOptions({
  name: "RoleFormDialog"
});

const props = defineProps<{
  visible: boolean;
  row: SysRole | null;
}>();

const emit = defineEmits<{
  "update:visible": [boolean];
  submitted: [];
}>();

const loading = ref(false);
const formRef = ref<FormInstance>();
const catalog = ref<PermGroup[]>([]);

const dialogVisible = computed({
  get: () => props.visible,
  set: (val: boolean) => emit("update:visible", val)
});

const isEdit = computed(() => Boolean(form.id));

const defaultForm = (): SysRoleForm => ({
  id: undefined,
  key: "",
  name: "",
  description: "",
  permissions: []
});

const form = reactive<SysRoleForm>(defaultForm());

const rules: FormRules = {
  name: [{ required: true, message: "请填写角色名称", trigger: "blur" }],
  key: [
    { required: true, message: "请填写角色标识", trigger: "blur" },
    {
      pattern: /^[a-zA-Z][a-zA-Z0-9_-]*$/,
      message: "字母开头，可含字母/数字/下划线/中划线",
      trigger: "blur"
    }
  ]
};

const totalCount = computed(() => form.permissions.length);

function isAllChecked(group: PermGroup) {
  return group.items.every(item => form.permissions.includes(item.code));
}

function toggleGroup(group: PermGroup, checked: boolean) {
  const codes = group.items.map(item => item.code);
  if (checked) {
    const merged = new Set([...form.permissions, ...codes]);
    form.permissions = Array.from(merged);
  } else {
    form.permissions = form.permissions.filter(code => !codes.includes(code));
  }
}

function toggleAll(checked: boolean) {
  if (!checked) {
    form.permissions = [];
    return;
  }
  const merged = new Set<string>();
  catalog.value.forEach(group =>
    group.items.forEach(item => merged.add(item.code))
  );
  form.permissions = Array.from(merged);
}

async function initForm() {
  Object.assign(form, defaultForm());
  if (props.row) {
    Object.assign(form, {
      id: props.row.id,
      key: props.row.key,
      name: props.row.name,
      description: props.row.description,
      permissions: [...(props.row.permissions || [])]
    });
  }
  formRef.value?.clearValidate();
  if (!catalog.value.length) {
    const { data } = await getPermissionCatalog();
    catalog.value = data ?? [];
  }
}

watch(
  () => props.visible,
  val => {
    if (val) initForm();
  }
);

async function handleSubmit() {
  await formRef.value?.validate();
  if (!form.permissions.length) {
    message("至少勾选一个权限，否则这个角色登录后什么都看不到", {
      type: "error"
    });
    return;
  }
  loading.value = true;
  try {
    const { code, message: msg } = await saveRole({ ...form });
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
    :title="isEdit ? '编辑角色' : '新建角色'"
    width="880px"
    append-to-body
    destroy-on-close
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="角色名称" prop="name">
            <el-input v-model="form.name" placeholder="仓管员" clearable />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="角色标识" prop="key">
            <el-input
              v-model="form.key"
              :disabled="Boolean(props.row?.builtin)"
              placeholder="warehouse"
              clearable
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="说明" prop="description">
        <el-input
          v-model="form.description"
          placeholder="这个角色负责什么、能操作哪些单据"
          clearable
        />
      </el-form-item>
      <el-form-item label="权限">
        <div class="w-full">
          <div class="mb-2 flex items-center gap-3">
            <el-checkbox
              :model-value="
                totalCount > 0 &&
                totalCount === catalog.reduce((n, g) => n + g.items.length, 0)
              "
              @change="(val: boolean) => toggleAll(val)"
            >
              全选
            </el-checkbox>
            <span class="text-xs text-(--el-text-color-secondary)">
              已选 {{ totalCount }} 项
            </span>
          </div>
          <div
            v-for="group in catalog"
            :key="group.group"
            class="perm-group rounded border border-(--el-border-color-lighter) p-2"
          >
            <div class="mb-1 flex items-center gap-3">
              <el-checkbox
                :model-value="isAllChecked(group)"
                @change="(val: boolean) => toggleGroup(group, val)"
              >
                <span class="font-medium">{{ group.group }}</span>
              </el-checkbox>
            </div>
            <el-checkbox-group v-model="form.permissions">
              <el-checkbox
                v-for="item in group.items"
                :key="item.code"
                :value="item.code"
              >
                {{ item.label }}
              </el-checkbox>
            </el-checkbox-group>
          </div>
        </div>
      </el-form-item>
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="权限码格式是「业务域:模块:动作」。菜单能不能看到由路由 meta.roles 控制，按钮能不能点由权限码控制，两层都配好才是完整的权限。"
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

<style scoped lang="scss">
.perm-group + .perm-group {
  margin-top: 8px;
}
</style>
