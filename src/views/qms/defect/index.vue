<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { hasPerm } from "@/utils/perm";
import { message } from "@/utils/message";
import AddFill from "~icons/ri/add-circle-line";
import SearchLine from "~icons/ri/search-line";
import Edit from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";
import Select from "~icons/ep/select";
import DefectForm from "./form/index.vue";
import { useDefect, processMap, statusMap } from "./utils/hook";
import { disposeDefect, createDefectFromInspection } from "./utils/api";
import { getInspectionList } from "@/views/qms/inspection/utils/api";

defineOptions({ name: "QMSDefect" });

const tableRef = ref();
const formVisible = ref(false);
const editingRow = ref<any>(null);

const disposeVisible = ref(false);
const disposingRow = ref<any>(null);
const disposeForm = reactive({ process: "", owner: "", remark: "" });
const disposing = ref(false);

const fromInspVisible = ref(false);
const inspOptions = ref<any[]>([]);
const pickedInspection = ref<number | null>(null);

const {
  form,
  loading,
  columns,
  dataList,
  stats,
  pagination,
  refresh,
  onFetch,
  onSearch,
  onReset,
  handleSizeChange,
  handleCurrentChange,
  handleClose,
  handleDelete
} = useDefect(tableRef);

const processOptions = computed(() =>
  Object.entries(processMap).map(([value, item]) => ({
    value,
    label: item.label
  }))
);

function openCreate() {
  editingRow.value = null;
  formVisible.value = true;
}

function openEdit(row: any) {
  editingRow.value = row;
  formVisible.value = true;
}

function openDispose(row: any) {
  disposingRow.value = row;
  disposeForm.process = row.process || "";
  disposeForm.owner = row.owner || "";
  disposeForm.remark = row.remark || "";
  disposeVisible.value = true;
}

async function submitDispose() {
  if (!disposeForm.process) {
    message("请选择处理方式", { type: "warning" });
    return;
  }
  disposing.value = true;
  try {
    const { code, message: msg } = await disposeDefect({
      id: disposingRow.value.id,
      process: disposeForm.process,
      owner: disposeForm.owner,
      remark: disposeForm.remark
    });
    message(msg || (code === 0 ? "已处理" : "处理失败"), {
      type: code === 0 ? "success" : "error"
    });
    if (code === 0) {
      disposeVisible.value = false;
      refresh();
    }
  } finally {
    disposing.value = false;
  }
}

async function openFromInspection() {
  fromInspVisible.value = true;
  pickedInspection.value = null;
  const { data } = await getInspectionList({ currentPage: 1, pageSize: 100 });
  inspOptions.value = (data.list || []).filter(
    (item: any) => Number(item.ngQty || 0) > 0
  );
}

async function submitFromInspection() {
  if (!pickedInspection.value) {
    message("请选择一张有不良的检验单", { type: "warning" });
    return;
  }
  const { code, message: msg } = await createDefectFromInspection(
    pickedInspection.value
  );
  message(msg || (code === 0 ? "已生成" : "生成失败"), {
    type: code === 0 ? "success" : "error"
  });
  if (code === 0) {
    fromInspVisible.value = false;
    refresh();
  }
}

function afterSubmit() {
  formVisible.value = false;
  refresh();
}
</script>

<template>
  <div class="main">
    <el-row :gutter="12" class="mb-3">
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">不良单总数</div>
          <div class="stat-value">
            {{ stats.total }}<span class="stat-unit">单</span>
          </div>
          <div class="stat-hint">覆盖检验与报工两个来源</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">待处理 / 处理中</div>
          <div class="stat-value">
            <span class="text-(--el-color-danger)">{{ stats.open }}</span>
            <span class="mx-1 text-(--el-text-color-secondary)">/</span>
            <span class="text-(--el-color-warning)">{{
              stats.processing
            }}</span>
          </div>
          <div class="stat-hint">没处理完的不许出货</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">未关闭不良数量</div>
          <div class="stat-value">
            {{ stats.pendingQty }}<span class="stat-unit">件</span>
          </div>
          <div class="stat-hint">返工/让步/退货/报废待定</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">已报废数量</div>
          <div class="stat-value">
            {{ stats.scrapQty }}<span class="stat-unit">件</span>
          </div>
          <div class="stat-hint">报废会扣库存，其他方式不扣</div>
        </el-card>
      </el-col>
    </el-row>

    <el-form
      :inline="true"
      :model="form"
      class="search-form bg-bg_color w-full pl-8 pt-3"
    >
      <el-form-item label="关键字：" prop="keyword">
        <el-input
          v-model="form.keyword"
          placeholder="不良单号 / 来源单号 / 物料 / 批次"
          clearable
          class="w-70!"
        />
      </el-form-item>
      <el-form-item label="状态：" prop="status">
        <el-select
          v-model="form.status"
          placeholder="全部"
          clearable
          class="w-30!"
        >
          <el-option
            v-for="(item, key) in statusMap"
            :key="key"
            :label="item.label"
            :value="key"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="处理方式：" prop="process">
        <el-select
          v-model="form.process"
          placeholder="全部"
          clearable
          class="w-34!"
        >
          <el-option
            v-for="item in processOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button
          type="primary"
          :icon="useRenderIcon(SearchLine)"
          :loading="loading"
          @click="onSearch"
        >
          搜索
        </el-button>
        <el-button :icon="useRenderIcon('ri:refresh-line')" @click="onReset">
          重置
        </el-button>
      </el-form-item>
    </el-form>

    <PureTableBar title="不良品处理" :columns="columns" @refresh="refresh">
      <template #buttons>
        <el-button
          v-if="hasPerm('qms:defect:create')"
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="openCreate"
        >
          新建不良单
        </el-button>
        <el-button
          v-if="hasPerm('qms:defect:create')"
          :icon="useRenderIcon(Select)"
          @click="openFromInspection"
        >
          从检验单转入
        </el-button>
      </template>
      <template v-slot="{ size, dynamicColumns }">
        <pure-table
          ref="tableRef"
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
          header-cell-class-name="table-header-cell"
          @page-size-change="handleSizeChange"
          @page-current-change="handleCurrentChange"
        >
          <template #operation="{ row }">
            <el-button
              v-if="row.status === 'open' && hasPerm('qms:defect:edit')"
              class="reset-margin"
              link
              type="primary"
              :size="size"
              :icon="useRenderIcon(Edit)"
              @click="openEdit(row)"
            >
              编辑
            </el-button>
            <el-button
              v-if="row.status === 'open' && hasPerm('qms:defect:dispose')"
              class="reset-margin"
              link
              type="warning"
              :size="size"
              :icon="useRenderIcon('ri:tools-fill')"
              @click="openDispose(row)"
            >
              处理
            </el-button>
            <el-button
              v-if="row.status === 'processing' && hasPerm('qms:defect:close')"
              class="reset-margin"
              link
              type="success"
              :size="size"
              :icon="useRenderIcon('ri:check-double-line')"
              @click="handleClose(row)"
            >
              关闭
            </el-button>
            <el-button
              v-if="row.status === 'open' && hasPerm('qms:defect:delete')"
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

    <DefectForm
      v-model:visible="formVisible"
      :row="editingRow"
      @submitted="afterSubmit"
    />

    <el-dialog
      v-model="disposeVisible"
      title="处理不良品"
      width="560px"
      append-to-body
    >
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        class="mb-4"
        title="选「报废」会按批次扣减库存并写流水；返工、让步接收、退回供应商只做记录，不动账。"
      />
      <el-form label-width="90px">
        <el-form-item label="不良单号">
          <span>{{ disposingRow?.defectNo }}</span>
        </el-form-item>
        <el-form-item label="物料 / 批次">
          <span>
            {{ disposingRow?.materialName }}（{{ disposingRow?.batchNo }}） 不良
            {{ disposingRow?.qty }}{{ disposingRow?.unit }}
          </span>
        </el-form-item>
        <el-form-item label="处理方式" required>
          <el-radio-group v-model="disposeForm.process">
            <el-radio-button
              v-for="item in processOptions"
              :key="item.value"
              :value="item.value"
            >
              {{ item.label }}
            </el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="责任人">
          <el-input v-model="disposeForm.owner" placeholder="谁负责这单处理" />
        </el-form-item>
        <el-form-item label="处理说明">
          <el-input
            v-model="disposeForm.remark"
            type="textarea"
            :rows="2"
            placeholder="返工方案、让步条件、退货单号等"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="disposeVisible = false">取消</el-button>
        <el-button type="primary" :loading="disposing" @click="submitDispose">
          确认处理
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="fromInspVisible"
      title="从检验单转入不良"
      width="640px"
      append-to-body
    >
      <el-alert
        type="info"
        :closable="false"
        show-icon
        class="mb-4"
        title="只列出有不良数量的检验单，转过去会自动带出物料、批次与不良代码。"
      />
      <el-select
        v-model="pickedInspection"
        filterable
        placeholder="选择检验单"
        class="w-full"
      >
        <el-option
          v-for="item in inspOptions"
          :key="item.id"
          :label="`${item.inspectionNo}｜${item.materialName}｜批次 ${item.batchNo}｜不良 ${item.ngQty}`"
          :value="item.id"
        />
      </el-select>
      <div
        v-if="!inspOptions.length"
        class="mt-3 text-xs text-(--el-text-color-secondary)"
      >
        当前没有带不良数量的检验单
      </div>
      <template #footer>
        <el-button @click="fromInspVisible = false">取消</el-button>
        <el-button type="primary" @click="submitFromInspection">
          生成不良单
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
:deep(.search-form) {
  border-bottom: 1px solid var(--el-border-color-light);
}

.stat-card {
  :deep(.el-card__body) {
    padding: 12px 16px;
  }
}

.stat-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.stat-value {
  margin-top: 4px;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.2;
}

.stat-unit {
  margin-left: 4px;
  font-size: 12px;
  font-weight: 400;
  color: var(--el-text-color-secondary);
}

.stat-hint {
  margin-top: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
