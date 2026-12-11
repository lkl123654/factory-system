import { computed, ref, onMounted } from "vue";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import { deleteSchedule, getScheduleWeek } from "./api";
import type {
  ScheduleEntry,
  ScheduleLoad,
  ScheduleWeek,
  PendingOrder
} from "./types";

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function formatDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function shiftDays(text: string, days: number) {
  const [year, month, day] = text.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return formatDate(date);
}

export function useSchedule() {
  const loading = ref(false);
  const week = ref<ScheduleWeek | null>(null);
  const formVisible = ref(false);
  const editingRow = ref<ScheduleEntry | null>(null);
  const presetDate = ref("");
  const presetMachine = ref("");

  const weekStart = ref("");

  const days = computed(() => week.value?.days || []);
  const machines = computed(() => week.value?.machines || []);
  const entries = computed(() => week.value?.entries || []);
  const pendingOrders = computed<PendingOrder[]>(
    () => week.value?.pendingOrders || []
  );
  const stats = computed(
    () =>
      week.value?.stats || {
        entries: 0,
        planQty: 0,
        busyMachines: 0,
        totalMachines: 0,
        avgRate: 0,
        overload: 0,
        pendingOrders: 0
      }
  );

  const rangeText = computed(() =>
    week.value ? `${week.value.weekStart} ~ ${week.value.weekEnd}` : ""
  );

  function loadAt(machine: string, date: string): ScheduleLoad | undefined {
    return (week.value?.load || []).find(
      item => item.machine === machine && item.date === date
    );
  }

  function entriesAt(machine: string, date: string) {
    return entries.value.filter(
      row =>
        row.machine === machine && row.startDate <= date && row.endDate >= date
    );
  }

  function loadRate(machine: string, date: string) {
    const load = loadAt(machine, date);
    if (!load || !load.capacity) return 0;
    return Math.min(100, Math.round((load.hours / load.capacity) * 100));
  }

  function loadText(machine: string, date: string) {
    const load = loadAt(machine, date);
    if (!load) return "0 / 8 h";
    const hours = Math.round(load.hours * 10) / 10;
    return `${hours} / ${load.capacity} h`;
  }

  function loadColor(machine: string, date: string) {
    const load = loadAt(machine, date);
    if (!load) return "var(--el-border-color-light)";
    if (load.over) return "#f56c6c";
    if (load.rate >= 80) return "#e6a23c";
    if (load.rate > 0) return "#67c23a";
    return "var(--el-border-color-light)";
  }

  async function fetchWeek(start?: string) {
    loading.value = true;
    try {
      const { code, data } = await getScheduleWeek(start);
      if (code === 0) {
        week.value = data;
        weekStart.value = data.weekStart;
      }
    } finally {
      loading.value = false;
    }
  }

  function goPrevWeek() {
    fetchWeek(shiftDays(weekStart.value, -7));
  }

  function goNextWeek() {
    fetchWeek(shiftDays(weekStart.value, 7));
  }

  function goThisWeek() {
    fetchWeek();
  }

  function openCreate(machine?: string, date?: string) {
    editingRow.value = null;
    presetMachine.value = machine || "";
    presetDate.value = date || "";
    formVisible.value = true;
  }

  function openEdit(row: ScheduleEntry) {
    editingRow.value = row;
    presetMachine.value = "";
    presetDate.value = "";
    formVisible.value = true;
  }

  async function handleDelete(row: ScheduleEntry) {
    await ElMessageBox.confirm(
      `取消工单 ${row.workOrderNo} 在 ${row.machine} 上的排程吗？`,
      "取消排程",
      { type: "warning", draggable: true }
    );
    const { code, message: msg } = await deleteSchedule(row.id);
    message(msg, { type: code === 0 ? "success" : "error" });
    if (code === 0) fetchWeek(weekStart.value);
  }

  function statusText(status: string) {
    if (status === "running") return "生产中";
    if (status === "done") return "已完工";
    return "已排程";
  }

  onMounted(() => fetchWeek());

  return {
    loading,
    week,
    formVisible,
    editingRow,
    presetMachine,
    presetDate,
    days,
    machines,
    entries,
    pendingOrders,
    stats,
    rangeText,
    weekStart,
    fetchWeek,
    goPrevWeek,
    goNextWeek,
    goThisWeek,
    loadAt,
    entriesAt,
    loadRate,
    loadText,
    loadColor,
    openCreate,
    openEdit,
    handleDelete,
    statusText
  };
}
