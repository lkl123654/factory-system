<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { useInbound } from "./utils/hook";
import { hasPerm } from "@/utils/perm";
import type { InboundDoc } from "./utils/types";
import InboundForm from "./form/index.vue";

import AddFill from "~icons/ri/add-circle-line";
import Search from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";
import View from "~icons/ep/view";
import EditPen from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";
import Check from "~icons/ep/select";

defineOptions({
  name: "WMSInbound"
});

const router = useRouter();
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
  handleAudit,
  handleDelete
} = useInbound(tableRef);

const dialogVisible = ref(false);
const currentRow = ref<InboundDoc | null>(null);

function handleAdd() {
  currentRow.value = null;
  dialogVisible.value = true;
}

function handleEdit(row: InboundDoc) {
  currentRow.value = row;
  dialogVisible.value = true;
}

function handleView(row: InboundDoc) {
  router.push(`/wms/inbound/detail/${row.id}`);
}

function onSubmitted() {
  dialogVisible.value = false;
  onFetch();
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
          placeholder="单据号 / 来源单号 / 往来单位 / 物料 / 批次"
          clearable
          class="w-70!"
          @keyup.enter="onSearch"
        />
      </el-form-item>
      <el-form-item label="类型：" prop="type">
        <el-select
          v-model="form.type"
          placeholder="全部"
          clearable
          class="w-32.5!"
        >
          <el-option label="采购入库" value="purchase" />
          <el-option label="完工入库" value="finished" />
          <el-option label="委外回厂" value="outsource" />
          <el-option label="退货入库" value="return" />
          <el-option label="盘盈入库" value="gain" />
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
          <el-option label="待检" value="pending" />
          <el-option label="已入库" value="stocked" />
          <el-option label="已作废" value="void" />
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

    <PureTableBar title="入库管理" :columns="columns" @refresh="onFetch">
      <template #buttons>
        <el-button
          v-if="hasPerm('wms:inbound:create')"
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="handleAdd"
        >
          新建入库单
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
              class="reset-margin"
              link
              type="primary"
              :size="size"
              :icon="useRenderIcon(View)"
              @click="handleView(row)"
            >
              详情
            </el-button>
            <el-button
              v-if="row.status === 'draft' && hasPerm('wms:inbound:edit')"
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
              v-if="row.status === 'draft' && hasPerm('wms:inbound:submit')"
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
              v-if="row.status === 'pending' && hasPerm('wms:inbound:audit')"
              class="reset-margin"
              link
              type="success"
              :size="size"
              :icon="useRenderIcon(Check)"
              @click="handleAudit(row)"
            >
              审核入库
            </el-button>
            <el-button
              v-if="row.status === 'draft' && hasPerm('wms:inbound:delete')"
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

    <InboundForm
      v-model:visible="dialogVisible"
      :row="currentRow"
      @submitted="onSubmitted"
    />
  </div>
</template>

<style scoped lang="scss">
:deep(.search-form) {
  border-bottom: 1px solid var(--el-border-color-light);
}
</style>
