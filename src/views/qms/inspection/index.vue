<script setup lang="ts">
import { ref, reactive, computed } from "vue";
import { message } from "@/utils/message";
import { useInspection, defectCodes } from "./utils/hook";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { hasPerm } from "@/utils/perm";
import { PureTableBar } from "@/components/RePureTableBar";
import InspectionForm from "./form/index.vue";
import type { InspectionDoc } from "./utils/types";

import AddFill from "~icons/ri/add-circle-line";
import Search from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";
import EditPen from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";
import Check from "~icons/ep/select";

defineOptions({
  name: "QMSInspection"
});

const tableRef = ref();

const {
  form,
  loading,
  columns,
  dataList,
  pagination,
  onSearch,
  onReset,
  onFetch,
  handleSizeChange,
  handleCurrentChange,
  handleSubmitDoc,
  handleJudge,
  handleDelete
} = useInspection(tableRef);

const dialogVisible = ref(false);
const currentRow = ref<InspectionDoc | null>(null);

function handleAdd() {
  currentRow.value = null;
  dialogVisible.value = true;
}

function handleEdit(row: InspectionDoc) {
  currentRow.value = row;
  dialogVisible.value = true;
}

function onSubmitted() {
  dialogVisible.value = false;
  onFetch();
}

/* ------- 判定弹窗：合格 / 不合格都在这里判 ------- */
const judgeVisible = ref(false);
const judging = ref(false);
const judgeRow = ref<InspectionDoc | null>(null);
const judgeForm = reactive({
  ngQty: 0,
  defectCode: "",
  remark: ""
});

const judgeOkQty = computed(() =>
  judgeRow.value ? Number(judgeRow.value.qty) - Number(judgeForm.ngQty || 0) : 0
);
const judgeRate = computed(() => {
  if (!judgeRow.value || !judgeRow.value.qty) return 100;
  return Number(((judgeOkQty.value / judgeRow.value.qty) * 100).toFixed(1));
});

function openJudge(row: InspectionDoc) {
  judgeRow.value = row;
  judgeForm.ngQty = 0;
  judgeForm.defectCode = "";
  judgeForm.remark = row.remark || "";
  judgeVisible.value = true;
}

async function submitJudge() {
  if (!judgeRow.value) return;
  const ngQty = Number(judgeForm.ngQty || 0);
  if (ngQty > 0 && !judgeForm.defectCode) {
    message("有不良品必须选择不良代码，否则良率没法归因", { type: "error" });
    return;
  }
  if (ngQty > judgeRow.value.qty) {
    message("不良数不能大于检验数", { type: "error" });
    return;
  }
  judging.value = true;
  try {
    const code = await handleJudge({
      id: judgeRow.value.id,
      ngQty,
      defectCode: judgeForm.defectCode,
      remark: judgeForm.remark
    });
    if (code === 0) judgeVisible.value = false;
  } finally {
    judging.value = false;
  }
}
</script>

<template>
  <div class="main-content">
    <el-form
      :inline="true"
      :model="form"
      class="search-form bg-bg_color w-full pl-8 pt-3"
    >
      <el-form-item label="关键字：" prop="keyword">
        <el-input
          v-model="form.keyword"
          placeholder="检验单号 / 来源单号 / 物料 / 批次"
          clearable
          class="w-70!"
          @keyup.enter="onSearch"
        />
      </el-form-item>
      <el-form-item label="类型：" prop="sourceType">
        <el-select
          v-model="form.sourceType"
          placeholder="全部"
          clearable
          class="w-32.5!"
        >
          <el-option label="来料检验" value="incoming" />
          <el-option label="首件检验" value="first" />
          <el-option label="巡检" value="patrol" />
          <el-option label="成品终检" value="final" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态：" prop="status">
        <el-select
          v-model="form.status"
          placeholder="全部"
          clearable
          class="w-30!"
        >
          <el-option label="草稿" value="draft" />
          <el-option label="待检验" value="waiting" />
          <el-option label="合格" value="passed" />
          <el-option label="不合格" value="failed" />
        </el-select>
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

    <PureTableBar title="检验单" :columns="columns" @refresh="onFetch">
      <template #buttons>
        <el-button
          v-if="hasPerm('qms:inspection:create')"
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="handleAdd"
        >
          新建检验单
        </el-button>
      </template>
      <template v-slot="{ size, dynamicColumns }">
        <pure-table
          ref="tableRef"
          adaptive
          :adaptiveConfig="{ offsetBottom: 108 }"
          row-key="id"
          align-whole="center"
          table-layout="auto"
          :loading="loading"
          :size="size"
          :data="dataList"
          :columns="dynamicColumns"
          :pagination="{ ...pagination, size }"
          :header-cell-style="{
            background: 'var(--el-table-row-hover-bg-color)',
            color: 'var(--el-text-color-primary)'
          }"
          @page-size-change="handleSizeChange"
          @page-current-change="handleCurrentChange"
        >
          <template #operation="{ row }">
            <el-button
              v-if="row.status === 'draft' && hasPerm('qms:inspection:create')"
              class="reset-margin"
              link
              type="primary"
              :size="size"
              :icon="useRenderIcon(EditPen)"
              @click="handleEdit(row)"
            >
              编辑
            </el-button>
            <el-button
              v-if="row.status === 'draft' && hasPerm('qms:inspection:create')"
              class="reset-margin"
              link
              type="warning"
              :size="size"
              :icon="useRenderIcon(Check)"
              @click="handleSubmitDoc(row)"
            >
              提交待检
            </el-button>
            <el-button
              v-if="row.status === 'waiting' && hasPerm('qms:inspection:judge')"
              class="reset-margin"
              link
              type="success"
              :size="size"
              :icon="useRenderIcon(Check)"
              @click="openJudge(row)"
            >
              判定
            </el-button>
            <el-button
              v-if="row.status === 'draft' && hasPerm('qms:inspection:delete')"
              class="reset-margin"
              link
              type="danger"
              :size="size"
              :icon="useRenderIcon(Delete)"
              @click="handleDelete(row)"
            >
              删除
            </el-button>
          </template>
        </pure-table>
      </template>
    </PureTableBar>

    <InspectionForm
      v-model:visible="dialogVisible"
      :row="currentRow"
      @submitted="onSubmitted"
    />

    <el-dialog
      v-model="judgeVisible"
      title="检验判定"
      width="620px"
      append-to-body
      destroy-on-close
    >
      <div v-if="judgeRow" class="mb-3 text-sm/6">
        <div>
          <span class="text-(--el-text-color-secondary)">检验单：</span>
          {{ judgeRow.inspNo }}（{{ judgeRow.materialName }} / 批次
          {{ judgeRow.batchNo }}）
        </div>
        <div>
          <span class="text-(--el-text-color-secondary)">检验数量：</span>
          {{ judgeRow.qty }} 件，抽样 {{ judgeRow.sampleQty }} 件
        </div>
      </div>
      <el-form label-width="96px">
        <el-form-item label="不良数量">
          <el-input-number
            v-model="judgeForm.ngQty"
            :min="0"
            :max="judgeRow?.qty ?? 0"
            class="w-40!"
          />
          <span class="ml-2 text-xs text-(--el-text-color-secondary)">
            0 表示全合格
          </span>
        </el-form-item>
        <el-form-item label="不良代码">
          <el-select
            v-model="judgeForm.defectCode"
            :disabled="!Number(judgeForm.ngQty)"
            :placeholder="
              Number(judgeForm.ngQty) ? '必须选择不良代码' : '无不良可不填'
            "
            class="w-full!"
          >
            <el-option
              v-for="code in defectCodes"
              :key="code"
              :label="code"
              :value="code"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="本次良率">
          <span class="text-lg font-medium">{{ judgeRate }}%</span>
          <span class="ml-2 text-xs text-(--el-text-color-secondary)">
            合格 {{ judgeOkQty }} / 检验 {{ judgeRow?.qty ?? 0 }}
          </span>
        </el-form-item>
        <el-form-item label="备注">
          <el-input
            v-model="judgeForm.remark"
            type="textarea"
            :rows="2"
            placeholder="不合格处理意见、返工要求等"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="judgeVisible = false">取消</el-button>
        <el-button type="primary" :loading="judging" @click="submitJudge">
          提交判定
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
:deep(.search-form) {
  border-bottom: 1px solid var(--el-border-color-light);
}
</style>
