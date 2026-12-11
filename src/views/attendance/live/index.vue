<script setup lang="ts">
import { useAttendanceLive } from "./hooks";

defineOptions({ name: "AttLive" });

const { loading, summary, kpi, rateColor, maxDept, autoRefresh, refresh } =
  useAttendanceLive();

const statusMap: Record<string, { text: string; type: string }> = {
  normal: { text: "正常", type: "success" },
  late: { text: "迟到", type: "warning" },
  early: { text: "早退", type: "warning" },
  fixed: { text: "补卡", type: "info" }
};
</script>

<template>
  <div v-loading="loading" class="att-live">
    <el-row :gutter="12" class="mb-3">
      <el-col :span="4">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">应到人数</div>
          <div class="stat-value">{{ kpi.expected }}</div>
          <div class="stat-note">在职员工（不含离职）</div>
        </el-card>
      </el-col>
      <el-col :span="4">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">已打卡</div>
          <div class="stat-value">
            {{ kpi.arrived }}
            <span class="stat-unit">人</span>
          </div>
          <div class="stat-note">今日有过上班卡</div>
        </el-card>
      </el-col>
      <el-col :span="4">
        <el-card shadow="never" class="stat-card highlight">
          <div class="stat-label">当前在岗</div>
          <div class="stat-value" style="color: #409eff">
            {{ kpi.onDuty }}
            <span class="stat-unit">人</span>
          </div>
          <div class="stat-note">已上班未下班</div>
        </el-card>
      </el-col>
      <el-col :span="4">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">出勤率</div>
          <div class="stat-value" :style="{ color: rateColor }">
            {{ kpi.rate }}
            <span class="stat-unit">%</span>
          </div>
          <div class="stat-note">已打卡 / 应到</div>
        </el-card>
      </el-col>
      <el-col :span="4">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">迟到 / 未到</div>
          <div class="stat-value">
            <span style="color: #e6a23c">{{ kpi.late }}</span>
            <span class="stat-unit">/</span>
            <span style="color: #f56c6c">{{ kpi.absent }}</span>
          </div>
          <div class="stat-note">迟到按班次规则算</div>
        </el-card>
      </el-col>
      <el-col :span="4">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">设备在线</div>
          <div class="stat-value">
            {{ kpi.devicesOnline }}
            <span class="stat-unit">/{{ kpi.devicesTotal }}</span>
          </div>
          <div class="stat-note">今日 {{ kpi.todayPunches }} 条打卡</div>
        </el-card>
      </el-col>
    </el-row>

    <div class="refresh-bar">
      <span class="dim">数据时间：{{ summary.generatedAt }}</span>
      <span class="dim">· 车间没有大屏也能用：手机打开这一页就是实时的</span>
      <div class="spacer" />
      <el-switch v-model="autoRefresh" active-text="10 秒自动刷新" />
      <el-button text type="primary" @click="refresh">立即刷新</el-button>
    </div>

    <el-row :gutter="12">
      <el-col :span="14">
        <el-card shadow="never" class="panel">
          <template #header>
            <div class="panel-head">
              <span>各车间在岗</span>
              <span class="dim">在岗 / 应到</span>
            </div>
          </template>
          <div v-for="dept in summary.byDept" :key="dept.dept" class="dept-row">
            <div class="dept-name">{{ dept.dept }}</div>
            <div class="dept-bar">
              <div
                class="dept-fill"
                :style="{ width: `${(dept.onDuty / maxDept) * 100}%` }"
              />
            </div>
            <div class="dept-num">
              <strong>{{ dept.onDuty }}</strong> / {{ dept.total }}
              <span v-if="dept.late" class="late-tag"
                >迟到 {{ dept.late }}</span
              >
            </div>
          </div>
        </el-card>

        <el-card shadow="never" class="panel mt-3">
          <template #header>
            <div class="panel-head">
              <span>在岗人员（{{ summary.onDutyList.length }}）</span>
              <span class="dim">按上班打卡时间</span>
            </div>
          </template>
          <el-table
            :data="summary.onDutyList"
            size="small"
            height="260"
            table-layout="auto"
          >
            <el-table-column prop="empCode" label="工号" width="90" />
            <el-table-column prop="name" label="姓名" width="90" />
            <el-table-column prop="dept" label="部门" min-width="120" />
            <el-table-column prop="post" label="岗位" min-width="100" />
            <el-table-column prop="shift" label="班次" width="80" />
            <el-table-column prop="inTime" label="上班打卡" width="100" />
          </el-table>
        </el-card>
      </el-col>

      <el-col :span="10">
        <el-card shadow="never" class="panel">
          <template #header>
            <div class="panel-head">
              <span>最近打卡</span>
              <span class="dim">设备实时上报</span>
            </div>
          </template>
          <div class="punch-list">
            <div
              v-for="item in summary.recent"
              :key="item.empCode + item.punchTime + item.type"
              class="punch-item"
            >
              <div class="punch-time">{{ item.punchTime.slice(11, 16) }}</div>
              <div class="punch-main">
                <div>
                  <strong>{{ item.name }}</strong>
                  <span class="dim"> · {{ item.empCode }}</span>
                  <el-tag
                    size="small"
                    :type="item.type === 'in' ? 'success' : 'info'"
                    class="ml-2"
                  >
                    {{ item.type === "in" ? "上班" : "下班" }}
                  </el-tag>
                  <el-tag
                    v-if="item.status !== 'normal'"
                    size="small"
                    :type="statusMap[item.status]?.type as any"
                    class="ml-1"
                  >
                    {{ statusMap[item.status]?.text }}
                  </el-tag>
                </div>
                <div class="dim">{{ item.dept }} · {{ item.deviceSn }}</div>
              </div>
            </div>
            <el-empty
              v-if="!summary.recent.length"
              description="今天还没有打卡记录"
              :image-size="60"
            />
          </div>
        </el-card>

        <el-card shadow="never" class="panel mt-3">
          <template #header>
            <div class="panel-head">
              <span>未打卡（{{ summary.absentList.length }}）</span>
              <span class="dim">可让他们找班组长补卡</span>
            </div>
          </template>
          <div class="absent-list">
            <div
              v-for="item in summary.absentList"
              :key="item.empCode"
              class="absent-item"
            >
              <span>{{ item.name }}</span>
              <span class="dim">{{ item.dept }} · {{ item.shift }}</span>
              <span class="dim">应 {{ item.workStart }}</span>
            </div>
            <el-empty
              v-if="!summary.absentList.length"
              description="全员已打卡"
              :image-size="60"
            />
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped lang="scss">
.att-live {
  .stat-card {
    :deep(.el-card__body) {
      padding: 12px 16px;
    }
  }

  .stat-card.highlight {
    border-color: #409eff;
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

  .stat-note {
    margin-top: 6px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .refresh-bar {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 6px 12px;
    margin-bottom: 12px;
    font-size: 12px;
    background: var(--el-fill-color-light);
    border-radius: 4px;
  }

  .spacer {
    flex: 1;
  }

  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .dept-row {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 6px 0;
  }

  .dept-name {
    width: 110px;
    font-size: 13px;
  }

  .dept-bar {
    flex: 1;
    height: 10px;
    overflow: hidden;
    background: var(--el-fill-color);
    border-radius: 6px;
  }

  .dept-fill {
    height: 100%;
    background: linear-gradient(90deg, #409eff, #67c23a);
    border-radius: 6px;
    transition: width 0.4s;
  }

  .dept-num {
    width: 130px;
    font-size: 13px;
    text-align: right;
  }

  .late-tag {
    margin-left: 6px;
    font-size: 12px;
    color: #e6a23c;
  }

  .punch-list,
  .absent-list {
    max-height: 300px;
    overflow-y: auto;
  }

  .punch-item {
    display: flex;
    gap: 10px;
    padding: 8px 0;
    border-bottom: 1px dashed var(--el-border-color-lighter);
  }

  .punch-time {
    width: 46px;
    font-size: 13px;
    font-weight: 600;
    color: var(--el-color-primary);
  }

  .punch-main {
    flex: 1;
    font-size: 13px;
    line-height: 1.5;
  }

  .absent-item {
    display: flex;
    justify-content: space-between;
    padding: 6px 0;
    font-size: 13px;
    border-bottom: 1px dashed var(--el-border-color-lighter);
  }

  .dim {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}
</style>
