<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getBoardSummary } from "./utils/api";
import type { BoardSummary } from "./utils/types";

defineOptions({ name: "MESBoard" });

const route = useRoute();
const router = useRouter();

/** /board 是不带 layout 的全屏路由，给车间电视用；/mes-execution/board 在系统里看，多一个「全屏打开」按钮 */
const isStandalone = computed(() => route.path === "/board");

const REFRESH_MS = 30000;

const summary = ref<BoardSummary | null>(null);
const loading = ref(false);
const errorText = ref("");
const clock = ref("");

let clockTimer: any = null;
let refreshTimer: any = null;

function pad(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

function tick() {
  const d = new Date();
  const week = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][
    d.getDay()
  ];
  clock.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${week} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

async function fetchSummary() {
  loading.value = true;
  try {
    const { data } = await getBoardSummary();
    summary.value = data;
    errorText.value = "";
  } catch {
    errorText.value = "看板数据加载失败，请检查网络或后端接口";
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  tick();
  clockTimer = setInterval(tick, 1000);
  fetchSummary();
  refreshTimer = setInterval(fetchSummary, REFRESH_MS);
});

onBeforeUnmount(() => {
  clearInterval(clockTimer);
  clearInterval(refreshTimer);
});

const kpi = computed(
  () =>
    summary.value?.kpi ?? {
      activeOrders: 0,
      producingOrders: 0,
      okQty: 0,
      ngQty: 0,
      rate: 0,
      finishRate: 0,
      stopMinutes: 0,
      runHours: 0,
      machinesRunning: 0,
      machinesTotal: 0
    }
);

const trend = computed(() => summary.value?.trend ?? []);
const processes = computed(() => summary.value?.processes ?? []);
const defects = computed(() => summary.value?.defects ?? []);
const stops = computed(() => summary.value?.stops ?? []);
const machines = computed(() => summary.value?.machines ?? []);
const orders = computed(() => summary.value?.orders ?? []);
const recent = computed(() => summary.value?.recent ?? []);

const trendMax = computed(() =>
  Math.max(1, ...trend.value.flatMap(i => [i.ok, i.ng]))
);
const processMax = computed(() =>
  Math.max(1, ...processes.value.map(i => i.value))
);
const defectMax = computed(() =>
  Math.max(1, ...defects.value.map(i => i.value))
);
const stopMax = computed(() => Math.max(1, ...stops.value.map(i => i.value)));

function percent(a: number, b: number) {
  if (!b) return 0;
  return Math.min(100, Math.round((a / b) * 100));
}

const orderStatusMap: Record<string, { text: string; color: string }> = {
  issued: { text: "已下达", color: "#8b93a7" },
  dispatched: { text: "已派工", color: "#3b9cff" },
  producing: { text: "生产中", color: "#22d3a8" },
  finished: { text: "已完工", color: "#f5b73d" }
};

function openStandalone() {
  window.open(`${location.origin}${location.pathname}#/board`, "_blank");
}

function goBack() {
  router.push("/mes/workorder");
}
</script>

<template>
  <div class="board-root" :class="{ 'is-standalone': isStandalone }">
    <header class="board-head">
      <div class="head-left">
        <span class="brand-dot" />
        <h1 class="board-title">CNC 车间生产看板</h1>
      </div>
      <div class="head-right">
        <span class="meta">{{ clock }}</span>
        <span class="meta">刷新于 {{ summary?.generatedAt || "-" }}</span>
        <span class="beating" :class="{ 'is-loading': loading }"
          >30s 自动刷新</span
        >
        <button v-if="!isStandalone" class="ghost-btn" @click="openStandalone">
          全屏打开
        </button>
        <button v-if="isStandalone" class="ghost-btn" @click="goBack">
          返回系统
        </button>
      </div>
    </header>

    <p v-if="errorText" class="board-error">{{ errorText }}</p>

    <section class="kpi-row">
      <div class="kpi-card">
        <p class="kpi-label">在制工单</p>
        <p class="kpi-value">
          {{ kpi.activeOrders }}<span class="kpi-unit">张</span>
        </p>
        <p class="kpi-sub">生产中 {{ kpi.producingOrders }} 张</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">在制完成率</p>
        <p class="kpi-value">
          {{ kpi.finishRate }}<span class="kpi-unit">%</span>
        </p>
        <p class="kpi-sub">已完工 / 计划数量</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">累计合格</p>
        <p class="kpi-value">{{ kpi.okQty }}<span class="kpi-unit">件</span></p>
        <p class="kpi-sub">不良 {{ kpi.ngQty }} 件</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">综合良率</p>
        <p class="kpi-value" :class="{ bad: kpi.rate < 95 }">
          {{ kpi.rate }}<span class="kpi-unit">%</span>
        </p>
        <p class="kpi-sub">合格 /（合格 + 不良）</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">机台稼动</p>
        <p class="kpi-value">
          {{ kpi.machinesRunning
          }}<span class="kpi-unit">/{{ kpi.machinesTotal }}</span>
        </p>
        <p class="kpi-sub">
          {{ percent(kpi.machinesRunning, kpi.machinesTotal) }}% 机台在跑
        </p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">累计停机</p>
        <p class="kpi-value">
          {{ kpi.stopMinutes }}<span class="kpi-unit">分</span>
        </p>
        <p class="kpi-sub">运行工时 {{ kpi.runHours }} h</p>
      </div>
    </section>

    <section class="board-grid">
      <div class="panel">
        <div class="panel-head">
          <h2>机台状态</h2>
          <span class="panel-note">按当前工单</span>
        </div>
        <ul class="machine-list">
          <li v-for="m in machines" :key="m.code" class="machine-item">
            <div class="machine-row">
              <span
                class="dot"
                :style="{
                  background: m.status === 'running' ? '#22d3a8' : '#8b93a7'
                }"
              />
              <span class="machine-code">{{ m.code }}</span>
              <span class="machine-state">
                {{ m.status === "running" ? "运行中" : "待机" }}
              </span>
            </div>
            <p class="machine-order">
              {{ m.orderNo || "无工单" }}
              <span v-if="m.product" class="machine-product">
                · {{ m.product }}
              </span>
            </p>
            <div class="bar-track">
              <div
                class="bar-fill"
                :class="{ idle: m.status !== 'running' }"
                :style="{ width: `${percent(m.finished, m.qty)}%` }"
              />
            </div>
            <p class="machine-foot">
              {{ m.finished }} / {{ m.qty }}
              <span v-if="m.owner">· {{ m.owner }}</span>
            </p>
          </li>
        </ul>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2>近 7 天报工量</h2>
          <span class="panel-note">
            <i class="legend ok" />合格 <i class="legend ng" />不良
          </span>
        </div>
        <div class="trend">
          <div v-for="item in trend" :key="item.date" class="trend-col">
            <div class="trend-bars">
              <div
                class="trend-bar ok"
                :style="{ height: `${(item.ok / trendMax) * 100}%` }"
                :title="`合格 ${item.ok}`"
              />
              <div
                class="trend-bar ng"
                :style="{ height: `${(item.ng / trendMax) * 100}%` }"
                :title="`不良 ${item.ng}`"
              />
            </div>
            <span class="trend-label">{{ item.label }}</span>
          </div>
          <p v-if="!trend.length" class="empty">暂无报工数据</p>
        </div>

        <div class="panel-head mt-4">
          <h2>工序产量</h2>
          <span class="panel-note">按合格数排序</span>
        </div>
        <ul class="cat-list">
          <li v-for="p in processes" :key="p.name" class="cat-item">
            <span class="cat-name">{{ p.name }}</span>
            <div class="bar-track">
              <div
                class="bar-fill cyan"
                :style="{ width: `${(p.value / processMax) * 100}%` }"
              />
            </div>
            <span class="cat-value">{{ p.value }}</span>
          </li>
          <li v-if="!processes.length" class="empty">暂无数据</li>
        </ul>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2>不良 TOP5</h2>
          <span class="panel-note">按不良数量</span>
        </div>
        <ul class="cat-list">
          <li v-for="d in defects" :key="d.name" class="cat-item">
            <span class="cat-name">{{ d.name }}</span>
            <div class="bar-track">
              <div
                class="bar-fill red"
                :style="{ width: `${(d.value / defectMax) * 100}%` }"
              />
            </div>
            <span class="cat-value">{{ d.value }}</span>
          </li>
          <li v-if="!defects.length" class="empty">没有不良记录，保持住</li>
        </ul>

        <div class="panel-head mt-4">
          <h2>停机 TOP5</h2>
          <span class="panel-note">按停机分钟</span>
        </div>
        <ul class="cat-list">
          <li v-for="s in stops" :key="s.name" class="cat-item">
            <span class="cat-name">{{ s.name }}</span>
            <div class="bar-track">
              <div
                class="bar-fill amber"
                :style="{ width: `${(s.value / stopMax) * 100}%` }"
              />
            </div>
            <span class="cat-value">{{ s.value }}′</span>
          </li>
          <li v-if="!stops.length" class="empty">暂无停机记录</li>
        </ul>
      </div>
    </section>

    <section class="board-grid bottom">
      <div class="panel">
        <div class="panel-head">
          <h2>在制工单进度</h2>
          <span class="panel-note">按完工数量排序</span>
        </div>
        <div class="table-wrap">
          <table class="board-table">
            <thead>
              <tr>
                <th>工单号</th>
                <th>客户 / 产品</th>
                <th>机台</th>
                <th class="num">完工</th>
                <th class="progress-col">进度</th>
                <th>状态</th>
                <th>交期</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="o in orders" :key="o.orderNo">
                <td class="mono">{{ o.orderNo }}</td>
                <td>
                  {{ o.customer }}
                  <span class="dim">· {{ o.product }}</span>
                </td>
                <td>{{ o.machine }}</td>
                <td class="num">{{ o.finished }} / {{ o.qty }}</td>
                <td class="progress-col">
                  <div class="bar-track">
                    <div
                      class="bar-fill"
                      :class="{ warn: percent(o.finished, o.qty) < 50 }"
                      :style="{ width: `${percent(o.finished, o.qty)}%` }"
                    />
                  </div>
                </td>
                <td>
                  <span
                    class="status-chip"
                    :style="{
                      color: orderStatusMap[o.status]?.color || '#8b93a7'
                    }"
                  >
                    {{ orderStatusMap[o.status]?.text || o.status }}
                  </span>
                </td>
                <td class="dim">{{ o.planEnd }}</td>
              </tr>
              <tr v-if="!orders.length">
                <td colspan="7" class="empty">暂无在制工单</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2>最近报工</h2>
          <span class="panel-note">实时滚动</span>
        </div>
        <ul class="recent-list">
          <li
            v-for="r in recent"
            :key="`${r.time}-${r.orderNo}`"
            class="recent-item"
          >
            <span class="recent-time">{{ r.time }}</span>
            <span class="recent-main">
              {{ r.process }} · {{ r.machine }}
              <span class="dim">{{ r.operator }}</span>
            </span>
            <span class="recent-qty">
              <b class="ok">{{ r.ok }}</b>
              <b v-if="r.ng" class="ng">/{{ r.ng }}</b>
            </span>
          </li>
          <li v-if="!recent.length" class="empty">暂无报工</li>
        </ul>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
.board-root {
  --ink: #e8f1ff;
  --dim: #8b93a7;
  --line: rgb(120 190 255 / 16%);
  --card: rgb(18 32 56 / 82%);

  box-sizing: border-box;
  min-height: 520px;
  padding: 16px;
  color: var(--ink);
  background:
    radial-gradient(
      1200px 600px at 20% -10%,
      rgb(34 211 168 / 14%),
      transparent 60%
    ),
    radial-gradient(
      1000px 500px at 90% 0%,
      rgb(59 156 255 / 16%),
      transparent 55%
    ),
    linear-gradient(180deg, #081020 0%, #0b1526 55%, #0a1120 100%);
  border-radius: 8px;
}

.board-root.is-standalone {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100vh;
  min-height: 0;
  padding: clamp(12px, 1.1vw, 22px);
  overflow: hidden;
  border-radius: 0;
}

.board-root.is-standalone .board-head,
.board-root.is-standalone .kpi-row {
  flex: 0 0 auto;
}

.board-root.is-standalone .kpi-row {
  margin: 0;
}

.board-root.is-standalone .board-grid {
  flex: 1 1 0;
  min-height: 0;
}

.board-root.is-standalone .board-grid.bottom {
  flex: 0 0 33vh;
  min-height: 0;
  margin-top: 0;
}

.board-root.is-standalone .panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.board-root.is-standalone .machine-list,
.board-root.is-standalone .cat-list,
.board-root.is-standalone .recent-list,
.board-root.is-standalone .table-wrap {
  min-height: 0;
  overflow: auto;
}

.board-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}

.head-left {
  display: flex;
  gap: 10px;
  align-items: center;
}

.brand-dot {
  width: 10px;
  height: 10px;
  background: #22d3a8;
  border-radius: 50%;
  box-shadow: 0 0 12px #22d3a8;
}

.board-title {
  margin: 0;
  font-size: clamp(18px, 1.5vw, 26px);
  font-weight: 700;
  letter-spacing: 2px;
}

.head-right {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 18px;
  align-items: center;
  font-size: 13px;
  color: var(--dim);
}

.beating {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  color: #22d3a8;
}

.beating::before {
  width: 6px;
  height: 6px;
  content: "";
  background: #22d3a8;
  border-radius: 50%;
}

.beating.is-loading::before {
  background: #f5b73d;
}

.ghost-btn {
  padding: 4px 12px;
  font-size: 13px;
  color: #9fd4ff;
  cursor: pointer;
  background: transparent;
  border: 1px solid rgb(120 190 255 / 35%);
  border-radius: 4px;
}

.ghost-btn:hover {
  color: #eaf6ff;
  border-color: #22d3a8;
}

.board-error {
  margin: 12px 0 0;
  font-size: 13px;
  color: #ff9b9b;
}

.kpi-row {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;
  margin: 14px 0;
}

.kpi-card {
  padding: 12px 14px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 8px;
}

.kpi-label {
  margin: 0;
  font-size: 13px;
  color: var(--dim);
}

.kpi-value {
  margin: 6px 0 2px;
  font-size: clamp(22px, 2.1vw, 34px);
  font-weight: 700;
  line-height: 1.1;
  color: #eaf6ff;
}

.kpi-value.bad {
  color: #ff9b9b;
}

.kpi-unit {
  margin-left: 4px;
  font-size: 13px;
  font-weight: 400;
  color: var(--dim);
}

.kpi-sub {
  margin: 0;
  font-size: 12px;
  color: var(--dim);
}

.board-grid {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 4fr) minmax(0, 3fr);
  gap: 12px;
}

.board-grid.bottom {
  grid-template-columns: minmax(0, 7fr) minmax(0, 3fr);
  margin-top: 12px;
}

.panel {
  padding: 12px 14px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 8px;
}

.panel-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 10px;
}

.panel-head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 1px;
}

.panel-note {
  font-size: 12px;
  color: var(--dim);
}

.mt-4 {
  margin-top: 18px;
}

.machine-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px 14px;
  padding: 0;
  margin: 0;
  list-style: none;
}

.cat-list,
.recent-list {
  padding: 0;
  margin: 0;
  list-style: none;
}

.table-wrap {
  width: 100%;
}

.machine-item {
  padding: 10px 0;
  border-bottom: 1px dashed rgb(120 190 255 / 12%);
}

.machine-item:last-child {
  border-bottom: none;
}

.machine-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.machine-code {
  font-size: 14px;
  font-weight: 600;
}

.machine-state {
  margin-left: auto;
  font-size: 12px;
  color: var(--dim);
}

.machine-order {
  margin: 4px 0 6px;
  font-size: 12px;
  color: #b9c7dd;
}

.machine-product {
  color: var(--dim);
}

.machine-foot {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--dim);
}

.bar-track {
  width: 100%;
  height: 6px;
  overflow: hidden;
  background: rgb(255 255 255 / 8%);
  border-radius: 999px;
}

.bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #22d3a8, #3b9cff);
  border-radius: 999px;
  transition: width 0.6s ease;
}

.bar-fill.idle {
  background: linear-gradient(90deg, #6b7688, #8b93a7);
}

.bar-fill.cyan {
  background: linear-gradient(90deg, #3b9cff, #7fd7ff);
}

.bar-fill.red {
  background: linear-gradient(90deg, #ff6b6b, #ff9b9b);
}

.bar-fill.amber {
  background: linear-gradient(90deg, #f5b73d, #ffd57e);
}

.bar-fill.warn {
  background: linear-gradient(90deg, #f5b73d, #22d3a8);
}

.trend {
  display: flex;
  gap: 8px;
  align-items: flex-end;
  height: 170px;
  padding-bottom: 4px;
}

.board-root.is-standalone .trend {
  flex: 1 1 auto;
  height: auto;
  min-height: 96px;
  max-height: 190px;
}

.trend-col {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  justify-content: flex-end;
  height: 100%;
}

.trend-bars {
  display: flex;
  gap: 3px;
  align-items: flex-end;
  justify-content: center;
  height: 100%;
}

.trend-bar {
  width: 45%;
  min-height: 2px;
  border-radius: 3px 3px 0 0;
  transition: height 0.6s ease;
}

.trend-bar.ok {
  background: linear-gradient(180deg, #22d3a8, rgb(34 211 168 / 35%));
}

.trend-bar.ng {
  background: linear-gradient(180deg, #ff6b6b, rgb(255 107 107 / 35%));
}

.trend-label {
  font-size: 11px;
  color: var(--dim);
  text-align: center;
}

.legend {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin: 0 4px 0 8px;
  border-radius: 2px;
}

.legend.ok {
  background: #22d3a8;
}

.legend.ng {
  background: #ff6b6b;
}

.cat-item {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr) 46px;
  gap: 8px;
  align-items: center;
  padding: 6px 0;
  font-size: 12px;
}

.cat-name {
  overflow: hidden;
  text-overflow: ellipsis;
  color: #b9c7dd;
  white-space: nowrap;
}

.cat-value {
  font-weight: 600;
  color: #eaf6ff;
  text-align: right;
}

.board-table {
  width: 100%;
  font-size: 12px;
  border-collapse: collapse;
}

.board-table th {
  padding: 6px 8px;
  font-weight: 500;
  color: var(--dim);
  text-align: left;
  border-bottom: 1px solid var(--line);
}

.board-table td {
  padding: 7px 8px;
  color: #b9c7dd;
  border-bottom: 1px dashed rgb(120 190 255 / 10%);
}

.board-table .num {
  text-align: right;
}

.progress-col {
  width: 18%;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #9fd4ff;
}

.dim {
  color: var(--dim);
}

.status-chip {
  font-weight: 600;
}

.recent-item {
  display: grid;
  grid-template-columns: 78px minmax(0, 1fr) 74px;
  gap: 8px;
  align-items: center;
  padding: 7px 0;
  font-size: 12px;
  border-bottom: 1px dashed rgb(120 190 255 / 12%);
}

.recent-time {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #9fd4ff;
}

.recent-main {
  overflow: hidden;
  text-overflow: ellipsis;
  color: #e8f1ff;
  white-space: nowrap;
}

.recent-qty {
  text-align: right;
}

.recent-qty .ok {
  color: #22d3a8;
}

.recent-qty .ng {
  color: #ff9b9b;
}

.empty {
  padding: 12px 0;
  font-size: 12px;
  color: var(--dim);
  text-align: center;
}

@media (width <= 1440px) {
  .kpi-row {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .board-grid,
  .board-grid.bottom {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
