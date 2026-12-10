<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { hasPerm } from "@/utils/perm";
import AddFill from "~icons/ri/add-circle-line";
import SearchLine from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";
import View from "~icons/ep/view";
import Delete from "~icons/ep/delete";
import StockTakeForm from "./form/index.vue";
import { useStockTake, warehouseOptions } from "./utils/hook";

defineOptions({ name: "WMSStockTake" });

const router = useRouter();
const tableRef = ref();
const formVisible = ref(false);

const {
  form,
  loading,
  columns,
  dataList,
  pagination,
  onFetch,
  onSearch,
  onReset,
  handleSizeChange,
  handleCurrentChange,
  handleDelete
} = useStockTake(tableRef);

function openDetail(row: { id: number }) {
  router.push(`/wms/stocktake/detail/${row.id}`);
}

function openForm() {
  formVisible.value = true;
}

function afterSubmit() {
  formVisible.value = false;
  onFetch();
}
</script>

<template>
  <div class="main">
    <el-form
      :inline="true"
      :model="form"
      class="search-form bg-bg_color w-full pl-8 pt-3"
    >
      <el-form-item label="关键字：" prop="keyword">
        <el-input
          v-model="form.keyword"
          placeholder="盘点单号 / 盘点人"
          clearable
          class="w-55!"
        />
      </el-form-item>
      <el-form-item label="仓库：" prop="warehouse">
        <el-select
          v-model="form.warehouse"
          placeholder="全部"
          clearable
          class="w-38!"
        >
          <el-option
            v-for="item in warehouseOptions"
            :key="item"
            :label="item"
            :value="item"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="状态：" prop="status">
        <el-select
          v-model="form.status"
          placeholder="全部"
          clearable
          class="w-32!"
        >
          <el-option label="草稿" value="draft" />
          <el-option label="待审核" value="pending" />
          <el-option label="已调整" value="adjusted" />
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

    <PureTableBar title="库存盘点" :columns="columns" @refresh="onFetch">
      <template #buttons>
        <el-button
          v-if="hasPerm('wms:stocktake:create')"
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="openForm"
        >
          新建盘点单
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
              class="reset-margin"
              link
              type="primary"
              :size="size"
              :icon="useRenderIcon(View)"
              @click="openDetail(row)"
            >
              详情
            </el-button>
            <el-button
              v-if="row.status === 'draft' && hasPerm('wms:stocktake:delete')"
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

    <StockTakeForm v-model:visible="formVisible" @submitted="afterSubmit" />
  </div>
</template>

<style scoped lang="scss">
:deep(.search-form) {
  border-bottom: 1px solid var(--el-border-color-light);
}
</style>
