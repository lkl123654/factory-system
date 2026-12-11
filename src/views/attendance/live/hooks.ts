import { computed, onMounted, onUnmounted, ref } from "vue";
import { getLive, getStats } from "../utils/api";
import type { AttStats, LiveSummary } from "../utils/types";

const emptyKpi = {
  expected: 0,
  arrived: 0,
  onDuty: 0,
  late: 0,
  early: 0,
  absent: 0,
  rate: 0,
  devicesOnline: 0,
  devicesTotal: 0,
  todayPunches: 0
};

export function useAttendanceLive() {
  const loading = ref(false);
  const summary = ref<LiveSummary>({
    generatedAt: "-",
    kpi: { ...emptyKpi },
    byDept: [],
    onDutyList: [],
    absentList: [],
    recent: []
  });
  const stats = ref<AttStats>({
    trend: [],
    today: { fixed: 0, late: 0, early: 0, absent: 0 }
  });
  const autoRefresh = ref(true);
  let timer: any = null;

  async function fetchLive() {
    loading.value = true;
    try {
      const { code, data } = await getLive();
      if (code === 0 && data) summary.value = data;
    } finally {
      loading.value = false;
    }
  }

  async function fetchStats() {
    const { code, data } = await getStats();
    if (code === 0 && data) stats.value = data;
  }

  async function refresh() {
    await Promise.all([fetchLive(), fetchStats()]);
  }

  const kpi = computed(() => summary.value.kpi);

  const rateColor = computed(() => {
    const rate = kpi.value.rate;
    if (rate >= 98) return "#67c23a";
    if (rate >= 95) return "#e6a23c";
    return "#f56c6c";
  });

  const maxDept = computed(() =>
    Math.max(1, ...summary.value.byDept.map(d => d.total))
  );

  function startTimer() {
    stopTimer();
    timer = setInterval(() => {
      if (autoRefresh.value) fetchLive();
    }, 10000);
  }

  function stopTimer() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  onMounted(() => {
    refresh();
    startTimer();
  });

  onUnmounted(stopTimer);

  return {
    loading,
    summary,
    stats,
    kpi,
    rateColor,
    maxDept,
    autoRefresh,
    refresh,
    fetchLive,
    fetchStats
  };
}
