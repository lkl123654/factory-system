<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import { hasPerm } from "@/utils/perm";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import Search from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";
import AddFill from "~icons/ri/add-circle-line";
import { useAttendanceRecord } from "./hook";
import { fixRecord, getEmployees } from "../utils/api";
import type { EmployeeRow } from "../utils/types";

defineOptions({ name: "AttRecord" });

const {
  loading,
  form,
  columns,
  dataList,
  pagination,
  onFetch,
  onSearch,
  onReset,
  handleSizeChange,
  handleCurrentChange
} = useAttendanceRecord();

const deptOptions = [
  "机加工一车间",
  "机加工二车间",
  "装配车间",
  "品质部",
  "仓储部",
  "生产部",
  "设备部",
  "人事行政部"
];

const statusOptions = [
  { value: "normal", label: "正常" },
  { value: "late", label: "迟到" },
  { value: "early", label: "早退" },
  { value: "fixed", label: "补卡" }
];

const fixVisible = ref(false);
const fixing = ref(false);
const employeeOptions = ref<EmployeeRow[]>([]);
const fixForm = reactive({
  empCode: "",
  date: "",
  time: "08:00",
  type: "in" as "in" | "out",
  remark: ""
});

const canFix = computed(() => hasPerm("att:record:fix"));

async function openFix() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  fixForm.empCode = "";
  fixForm.date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  fixForm.time = form.date ? "08:00" : fixForm.time;
  fixForm.type = "in";
  fixForm.remark = "";
  fixVisible.value = true;
  if (!employeeOptions.value.length) {
    const { data } = await getEmployees({ currentPage: 1, pageSize: 300 });
    employeeOptions.value = data.list ?? [];
  }
}

async function submitFix() {
  if (!fixForm.empCode) {
    message("先选员工", { type: "warning" });
    return;
  }
  if (!fixForm.time) {
    message("填打卡时间", { type: "warning" });
    return;
  }
  fixing.value = true;
  try {
    const { code, message: msg } = await fixRecord({
      empCode: fixForm.empCode,
      date: fixForm.date,
      time: fixForm.time,
      type: fixForm.type,
      remark: fixForm.remark
    });
    message(msg, { type: code === 0 ? "success" : "error" });
    if (code === 0) {
      fixVisible.value = false;
      onFetch();
    }
  } finally {
    fixing.value = false;
  }
}

function handleImport() {
  ElMessageBox.alert(
    "老设备（只能导出文件）走「考勤设备 → CSV 导入」：把 工号,时间,in|out 三列贴进去即可，导入后和实时记录走同一套迟到判定。",
    "CSV 导入入口",
    { confirmButtonText: "知道了" }
  );
}
</script>

<template>
  <div class="att-record">
    <el-form
      :inline="true"
      :model="form"
      class="search-form bg-bg_color w-full pl-8 pt-3"
    >
      <el-form-item label="日期：">
        <el-date-picker
          v-model="form.date"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="默认今天"
          class="w-40!"
          @change="onSearch"
        />
      </el-form-item>
      <el-form-item label="部门：">
        <el-select
          v-model="form.dept"
          placeholder="全部"
          clearable
          class="w-36!"
        >
          <el-option v-for="d in deptOptions" :key="d" :label="d" :value="d" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态：">
        <el-select
          v-model="form.status"
          placeholder="全部"
          clearable
          class="w-28!"
        >
          <el-option
            v-for="s in statusOptions"
            :key="s.value"
            :label="s.label"
            :value="s.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="关键字：">
        <el-input
          v-model="form.keyword"
          placeholder="工号 / 姓名 / 设备号"
          clearable
          class="w-52!"
        />
      </el-form-item>
      <el-form-item>
        <el-button
          type="primary"
          :icon="useRenderIcon(Search)"
          :loading="loading"
          @click="onSearch"
        >
          搜索
        </el-button>
        <el-button :icon="useRenderIcon(Refresh)" @click="onReset"
          >重置</el-button
        >
      </el-form-item>
    </el-form>

    <PureTableBar title="打卡记录" :columns="columns" @refresh="onFetch">
      <template #buttons>
        <el-button
          v-if="canFix"
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="openFix"
        >
          补卡登记
        </el-button>
        <el-button text type="primary" @click="handleImport"
          >CSV 导入说明</el-button
        >
      </template>
      <template v-slot="{ size, dynamicColumns }">
        <pure-table
          border
          adaptive
          :adaptiveConfig="{ offsetBottom: 108 }"
          align-whole="center"
          row-key="id"
          table-layout="auto"
          :loading="loading"
          :size="size"
          :data="dataList"
          :columns="dynamicColumns"
          :pagination="{ ...pagination, size }"
          :header-cell-style="{
            background: 'var(--el-fill-color-light)',
            color: 'var(--el-text-color-primary)'
          }"
          @page-size-change="handleSizeChange"
          @page-current-change="handleCurrentChange"
        />
      </template>
    </PureTableBar>

    <el-dialog
      v-model="fixVisible"
      title="补卡登记"
      width="520px"
      append-to-body
    >
      <el-form :model="fixForm" label-width="88px">
        <el-form-item label="员工" required>
          <el-select
            v-model="fixForm.empCode"
            filterable
            placeholder="按工号 / 姓名搜索"
            class="w-full"
          >
            <el-option
              v-for="e in employeeOptions"
              :key="e.empCode"
              :label="`${e.empCode} ${e.name} · ${e.dept}`"
              :value="e.empCode"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="日期" required>
          <el-date-picker
            v-model="fixForm.date"
            type="date"
            value-format="YYYY-MM-DD"
            class="w-full"
          />
        </el-form-item>
        <el-form-item label="时间" required>
          <el-time-picker
            v-model="fixForm.time"
            value-format="HH:mm"
            format="HH:mm"
            class="w-full"
          />
        </el-form-item>
        <el-form-item label="类型">
          <el-radio-group v-model="fixForm.type">
            <el-radio-button value="in">上班</el-radio-button>
            <el-radio-button value="out">下班</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="原因">
          <el-input
            v-model="fixForm.remark"
            type="textarea"
            :rows="2"
            placeholder="例如：忘带工牌，班组长确认"
          />
        </el-form-item>
        <el-alert
          type="info"
          :closable="false"
          title="同一天同类型只能补一条；补卡会标「补卡」状态，不覆盖设备原始记录"
        />
      </el-form>
      <template #footer>
        <el-button @click="fixVisible = false">取消</el-button>
        <el-button type="primary" :loading="fixing" @click="submitFix"
          >确定补卡</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
.att-record {
  :deep(.search-form) {
    border-bottom: 1px solid var(--el-border-color-light);
  }
}
</style>
