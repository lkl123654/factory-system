<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import { hasPerm } from "@/utils/perm";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import AddFill from "~icons/ri/add-circle-line";
import Refresh from "~icons/ep/refresh";
import Sync from "~icons/ri/refresh-line";
import {
  deleteDevice,
  getDevices,
  getIntegration,
  importRecords,
  saveDevice,
  syncDevice
} from "../utils/api";
import type { DeviceRow, IntegrationInfo } from "../utils/types";

defineOptions({ name: "AttDevice" });

const loading = ref(false);
const list = ref<DeviceRow[]>([]);
const integration = ref<IntegrationInfo | null>(null);
const activeTab = ref("adms");

const protocolMap: Record<string, string> = {
  adms: "中控主动推",
  http: "HTTP 上报",
  file: "文件导入"
};

const canManage = computed(() => hasPerm("att:device:manage"));

async function fetchList() {
  loading.value = true;
  try {
    const { code, data } = await getDevices();
    if (code === 0) list.value = data.list ?? [];
  } finally {
    loading.value = false;
  }
}

async function fetchIntegration() {
  const { code, data } = await getIntegration();
  if (code === 0) integration.value = data;
}

const dialogVisible = ref(false);
const saving = ref(false);
const form = reactive({
  id: 0,
  sn: "",
  name: "",
  location: "",
  model: "",
  ip: "",
  protocol: "adms",
  status: "normal"
});

function openCreate() {
  Object.assign(form, {
    id: 0,
    sn: "",
    name: "",
    location: "",
    model: "ZKTeco iFace702",
    ip: "",
    protocol: "adms",
    status: "normal"
  });
  dialogVisible.value = true;
}

function openEdit(row: any) {
  Object.assign(form, {
    id: row.id,
    sn: row.sn,
    name: row.name,
    location: row.location,
    model: row.model,
    ip: row.ip,
    protocol: row.protocol,
    status: row.status
  });
  dialogVisible.value = true;
}

async function submitForm() {
  if (!form.sn) {
    message("设备序列号必填（要和机器上的一致）", { type: "warning" });
    return;
  }
  saving.value = true;
  try {
    const { code, message: msg } = await saveDevice({ ...form });
    message(msg, { type: code === 0 ? "success" : "error" });
    if (code === 0) {
      dialogVisible.value = false;
      fetchList();
    }
  } finally {
    saving.value = false;
  }
}

async function handleSync(row: any) {
  const { code, message: msg } = await syncDevice(row.id);
  message(msg, { type: code === 0 ? "success" : "warning" });
  fetchList();
}

async function handleDelete(row: any) {
  await ElMessageBox.confirm(
    `删除后这台设备再上报会被丢弃，确认删除「${row.name}」吗？`,
    "删除设备",
    { type: "warning", confirmButtonText: "删除", cancelButtonText: "取消" }
  );
  const { code, message: msg } = await deleteDevice(row.id);
  message(msg, { type: code === 0 ? "success" : "error" });
  fetchList();
}

const importVisible = ref(false);
const importForm = reactive({ deviceSn: "", csv: "" });
const importing = ref(false);

function openImport() {
  importForm.deviceSn = list.value[0]?.sn || "";
  importForm.csv = "E1001,2026-12-11 08:01,in\nE1001,2026-12-11 17:05,out";
  importVisible.value = true;
}

async function submitImport() {
  if (!importForm.deviceSn || !importForm.csv) {
    message("设备与 CSV 内容都要填", { type: "warning" });
    return;
  }
  importing.value = true;
  try {
    const { code, data, message: msg } = await importRecords({ ...importForm });
    message(code === 0 ? `${msg}（解析 ${data?.parsed ?? 0} 行）` : msg, {
      type: code === 0 ? "success" : "error"
    });
    if (code === 0) {
      importVisible.value = false;
      fetchList();
    }
  } finally {
    importing.value = false;
  }
}

onMounted(() => {
  fetchList();
  fetchIntegration();
});
</script>

<template>
  <div class="att-device">
    <el-alert
      class="mb-3"
      type="info"
      :closable="false"
      show-icon
      title="打卡机不经过浏览器：设备把记录推给服务器，页面只是看数据。下面三种接法任选一种，按厂里设备实际情况来。"
    />

    <el-card shadow="never" class="mb-3">
      <template #header>
        <div class="panel-head">
          <span>考勤设备</span>
          <div class="flex gap-2">
            <el-button text type="primary" @click="openImport"
              >CSV 导入</el-button
            >
            <el-button
              v-if="canManage"
              type="primary"
              :icon="useRenderIcon(AddFill)"
              @click="openCreate"
            >
              新增设备
            </el-button>
            <el-button :icon="useRenderIcon(Refresh)" @click="fetchList"
              >刷新</el-button
            >
          </div>
        </div>
      </template>
      <el-table
        v-loading="loading"
        :data="list"
        table-layout="auto"
        row-key="id"
      >
        <el-table-column label="设备" min-width="200">
          <template #default="{ row }">
            <div>{{ row.name }}</div>
            <div class="dim">{{ row.sn }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="location" label="位置" min-width="150" />
        <el-table-column prop="model" label="型号" min-width="140" />
        <el-table-column prop="ip" label="IP" width="130" />
        <el-table-column label="接入协议" width="120">
          <template #default="{ row }">
            <el-tag size="small">{{
              protocolMap[row.protocol] || row.protocol
            }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <el-tag size="small" :type="row.online ? 'success' : 'danger'">
              {{ row.online ? "在线" : "离线" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="最后心跳" min-width="140">
          <template #default="{ row }">{{ row.lastHeartbeat || "-" }}</template>
        </el-table-column>
        <el-table-column prop="todayCount" label="今日上报" width="100" />
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button
              link
              type="primary"
              :icon="useRenderIcon(Sync)"
              @click="handleSync(row)"
            >
              立即同步
            </el-button>
            <el-button
              v-if="canManage"
              link
              type="primary"
              @click="openEdit(row)"
            >
              编辑
            </el-button>
            <el-button
              v-if="canManage"
              link
              type="danger"
              @click="handleDelete(row)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-card v-if="integration" shadow="never">
      <template #header>
        <div class="panel-head">
          <span>打卡机怎么接进来</span>
          <span class="dim">接口信息更新于 {{ integration.updatedAt }}</span>
        </div>
      </template>
      <el-tabs v-model="activeTab">
        <el-tab-pane
          v-for="method in integration.methods"
          :key="method.key"
          :label="method.name"
          :name="method.key"
        >
          <p class="dim">{{ method.hint }}</p>
          <ol class="steps">
            <li v-for="(step, index) in method.steps" :key="index">
              {{ step }}
            </li>
          </ol>
          <pre class="sample">{{ method.sample }}</pre>
        </el-tab-pane>
      </el-tabs>
      <el-divider content-position="left">上报字段</el-divider>
      <el-table :data="integration.fields" size="small" table-layout="auto">
        <el-table-column prop="field" label="字段" width="140" />
        <el-table-column prop="desc" label="说明" />
      </el-table>
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="form.id ? '编辑设备' : '新增设备'"
      width="560px"
      append-to-body
    >
      <el-form :model="form" label-width="100px">
        <el-form-item label="序列号" required>
          <el-input
            v-model="form.sn"
            placeholder="设备机身上的 SN，必须完全一致"
          />
        </el-form-item>
        <el-form-item label="设备名称" required>
          <el-input
            v-model="form.name"
            placeholder="例如：一号车间东门打卡机"
          />
        </el-form-item>
        <el-form-item label="安装位置">
          <el-input
            v-model="form.location"
            placeholder="例如：机加工一车间 · 东门"
          />
        </el-form-item>
        <el-form-item label="型号">
          <el-input
            v-model="form.model"
            placeholder="ZKTeco iFace702 / 海康 DS-K1T"
          />
        </el-form-item>
        <el-form-item label="IP 地址">
          <el-input v-model="form.ip" placeholder="192.168.x.x" />
        </el-form-item>
        <el-form-item label="接入协议">
          <el-radio-group v-model="form.protocol">
            <el-radio-button value="adms">中控主动推</el-radio-button>
            <el-radio-button value="http">HTTP 上报</el-radio-button>
            <el-radio-button value="file">文件导入</el-radio-button>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm"
          >保存</el-button
        >
      </template>
    </el-dialog>

    <el-dialog
      v-model="importVisible"
      title="CSV 导入打卡记录"
      width="620px"
      append-to-body
    >
      <el-form :model="importForm" label-width="90px">
        <el-form-item label="设备" required>
          <el-select v-model="importForm.deviceSn" class="w-full">
            <el-option
              v-for="d in list"
              :key="d.sn"
              :label="`${d.name}（${d.sn}）`"
              :value="d.sn"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="CSV 内容" required>
          <el-input
            v-model="importForm.csv"
            type="textarea"
            :rows="8"
            placeholder="每行 工号,时间,in|out"
          />
        </el-form-item>
        <el-alert
          type="info"
          :closable="false"
          title="格式：工号,YYYY-MM-DD HH:mm,in|out；导入后按班次规则重新判定迟到早退"
        />
      </el-form>
      <template #footer>
        <el-button @click="importVisible = false">取消</el-button>
        <el-button type="primary" :loading="importing" @click="submitImport"
          >开始导入</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
.att-device {
  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .dim {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .steps {
    padding-left: 20px;
    margin: 8px 0;
    font-size: 13px;
    line-height: 1.9;
  }

  .sample {
    padding: 12px;
    overflow-x: auto;
    font-size: 12px;
    line-height: 1.7;
    white-space: pre-wrap;
    background: var(--el-fill-color-light);
    border-radius: 4px;
  }
}
</style>
