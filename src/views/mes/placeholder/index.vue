<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";

const route = useRoute();
const title = computed(() => String(route.meta?.title ?? "建设中"));
</script>

<template>
  <div class="p-4">
    <el-card shadow="never">
      <div class="py-10 text-center">
        <el-tag type="warning" effect="plain" size="large">二期规划中</el-tag>
        <h3 class="mt-5 mb-2 text-lg font-medium">{{ title }}</h3>
        <p
          class="text-sm text-[rgba(42,46,54,0.6)] dark:text-[rgba(220,220,242,0.6)]"
        >
          一期先打通「生产工单 → 车间报工 → 完工入库 → 库存台账」这条最小闭环，
          本模块的字段与单据模型已在方案中定义，接口就绪后按同一套页面骨架补齐。
        </p>
        <p
          class="mt-6 text-xs text-[rgba(42,46,54,0.4)] dark:text-[rgba(220,220,242,0.4)]"
        >
          当前路由：{{ route.path }}
        </p>
      </div>
    </el-card>
  </div>
</template>
