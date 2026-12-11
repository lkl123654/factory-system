/**
 * 共享的考勤内存库（mock 专用，不进生产包）
 *
 * 和 erp-store / erp-auth 一样挂到 globalThis：vite-plugin-fake-server 会把每个
 * mock 文件各打一份，只有挂全局对象，设备上报接口和页面查询才看得见同一份数据。
 *
 * 这里模拟的是「考勤机已经在推数据」之后的样子：
 *   - 设备（device）记录 SN / 位置 / 协议 / 最后心跳
 *   - 员工（employee）是花名册，不含系统账号，一线员工不登录系统
 *   - 打卡流水（punch）是设备上报的原始记录，迟到/早退由班次规则算出来
 *
 * 真实后端要做的就是把 ingest() 换成落库 + 用定时任务算考勤日结。
 */

export type ShiftKey = "day" | "middle" | "night";

export interface ShiftDef {
  key: ShiftKey;
  name: string;
  /** 上班时间 HH:mm */
  workStart: string;
  /** 下班时间 HH:mm */
  workEnd: string;
  /** 超过这个时间算迟到 */
  lateAfter: string;
}

export interface Employee {
  id: number;
  empCode: string;
  name: string;
  dept: string;
  post: string;
  shiftKey: ShiftKey;
  /** 卡号 / 指纹 ID，设备上报时带的唯一标识 */
  cardNo: string;
  status: "active" | "left";
  joinDate: string;
}

export interface Device {
  id: number;
  sn: string;
  name: string;
  location: string;
  model: string;
  ip: string;
  /** adms = 中控主动推；http = 通用 HTTP 上报；file = 只能导出文件再导入 */
  protocol: "adms" | "http" | "file";
  online: boolean;
  lastHeartbeat: string;
  todayCount: number;
  status: "normal" | "offline" | "paused";
}

export interface Punch {
  id: number;
  empCode: string;
  name: string;
  dept: string;
  /** YYYY-MM-DD HH:mm */
  punchTime: string;
  type: "in" | "out";
  deviceSn: string;
  /** 卡 / 指纹 / 人脸 / 手工补卡 */
  mode: string;
  /** normal 正常 / late 迟到 / early 早退 / fixed 补卡 */
  status: "normal" | "late" | "early" | "fixed";
  remark?: string;
}

export const shifts: ShiftDef[] = [
  {
    key: "day",
    name: "白班",
    workStart: "08:00",
    workEnd: "17:00",
    lateAfter: "08:05"
  },
  {
    key: "middle",
    name: "中班",
    workStart: "16:00",
    workEnd: "24:00",
    lateAfter: "16:05"
  },
  {
    key: "night",
    name: "夜班",
    workStart: "00:00",
    workEnd: "08:00",
    lateAfter: "00:05"
  }
];

const DEPTS = [
  { dept: "机加工一车间", count: 10, post: "CNC 操作工", shiftKey: "day" as ShiftKey },
  { dept: "机加工二车间", count: 8, post: "CNC 操作工", shiftKey: "day" as ShiftKey },
  { dept: "装配车间", count: 7, post: "装配工", shiftKey: "middle" as ShiftKey },
  { dept: "品质部", count: 3, post: "检验员", shiftKey: "day" as ShiftKey },
  { dept: "仓储部", count: 3, post: "仓管员", shiftKey: "day" as ShiftKey },
  { dept: "生产部", count: 2, post: "生产文员", shiftKey: "day" as ShiftKey },
  { dept: "设备部", count: 2, post: "设备维修", shiftKey: "night" as ShiftKey },
  { dept: "人事行政部", count: 1, post: "考勤专员", shiftKey: "day" as ShiftKey }
];

const SURNAMES = "王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗";
const GIVEN = ["建国", "志强", "海涛", "小明", "振华", "立新", "永强", "国庆", "德明", "少华", "文斌", "俊杰", "春雷", "红梅", "秀兰", "丽娟", "玉兰", "桂芳", "小燕", "晓东"];

function pad(n: number, len = 2) {
  return String(n).padStart(len, "0");
}

export function dateKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function timeKey(d: Date) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fmt(d: Date) {
  return `${dateKey(d)} ${timeKey(d)}`;
}

function createRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const rnd = createRandom(20261211);

function buildEmployees(): Employee[] {
  const list: Employee[] = [];
  let id = 1;
  DEPTS.forEach(group => {
    for (let i = 0; i < group.count; i++) {
      const sur = SURNAMES[Math.floor(rnd() * SURNAMES.length)];
      const giv = GIVEN[Math.floor(rnd() * GIVEN.length)];
      list.push({
        id,
        empCode: `E${1000 + id}`,
        name: `${sur}${giv}`,
        dept: group.dept,
        post: group.post,
        shiftKey: group.shiftKey,
        cardNo: String(8000000 + id * 137),
        status: "active",
        joinDate: `202${3 + (id % 3)}-${pad(1 + (id % 12))}-${pad(1 + (id % 27))}`
      });
      id += 1;
    }
  });
  return list;
}

const initialEmployees = buildEmployees();

const initialDevices: Device[] = [
  {
    id: 1,
    sn: "CKZB-2024-0148",
    name: "一号车间东门打卡机",
    location: "机加工一车间 · 东门",
    model: "ZKTeco iFace702",
    ip: "192.168.10.61",
    protocol: "adms",
    online: true,
    lastHeartbeat: "2026-12-11 22:37",
    todayCount: 0,
    status: "normal"
  },
  {
    id: 2,
    sn: "CKZB-2024-0149",
    name: "二号车间西门打卡机",
    location: "机加工二车间 · 西门",
    model: "ZKTeco iFace702",
    ip: "192.168.10.62",
    protocol: "adms",
    online: true,
    lastHeartbeat: "2026-12-11 22:36",
    todayCount: 0,
    status: "normal"
  },
  {
    id: 3,
    sn: "CKZB-2024-0150",
    name: "办公楼门厅打卡机",
    location: "办公楼 · 门厅",
    model: "ZKTeco F18",
    ip: "192.168.10.63",
    protocol: "http",
    online: true,
    lastHeartbeat: "2026-12-11 22:35",
    todayCount: 0,
    status: "normal"
  },
  {
    id: 4,
    sn: "CKZB-2022-0031",
    name: "老仓库打卡机（待更换）",
    location: "成品仓 · 侧门",
    model: "ZKTeco K40",
    ip: "192.168.10.64",
    protocol: "file",
    online: false,
    lastHeartbeat: "2026-12-08 17:20",
    todayCount: 0,
    status: "offline"
  }
];

function minutesOf(hm: string) {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}

function shiftOf(emp: Employee) {
  return shifts.find(s => s.key === emp.shiftKey) || shifts[0];
}

function deviceSnOf(emp: Employee) {
  if (emp.dept === "机加工二车间") return "CKZB-2024-0149";
  if (["生产部", "人事行政部", "品质部"].includes(emp.dept)) return "CKZB-2024-0150";
  return "CKZB-2024-0148";
}

/** 按班次规则判定这条打卡的迟到/早退 */
function stampStatus(type: "in" | "out", hm: string, shift: ShiftDef): Punch["status"] {
  if (type === "in" && minutesOf(hm) > minutesOf(shift.lateAfter)) return "late";
  if (type === "out" && minutesOf(hm) < minutesOf(shift.workEnd)) return "early";
  return "normal";
}

function addMinutes(hm: string, delta: number) {
  const total = (minutesOf(hm) + delta + 24 * 60) % (24 * 60);
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

function buildPunches(emps: Employee[]): Punch[] {
  const list: Punch[] = [];
  const now = new Date();
  for (let dayOffset = 6; dayOffset >= 0; dayOffset--) {
    const day = new Date(now.getTime() - dayOffset * 86400000);
    const key = dateKey(day);
    const isToday = dayOffset === 0;
    emps.forEach(emp => {
      if (emp.status !== "active") return;
      if (rnd() < 0.06) return; // 约 6% 缺卡，用来演示异常
      const shift = shiftOf(emp);
      const inDelta = Math.floor(rnd() * 40) - 20;
      const inTime = addMinutes(shift.workStart, inDelta);
      const inAt = `${key} ${inTime}`;
      if (inAt <= fmt(now)) {
        list.push({
          id: list.length + 1,
          empCode: emp.empCode,
          name: emp.name,
          dept: emp.dept,
          punchTime: inAt,
          type: "in",
          deviceSn: deviceSnOf(emp),
          mode: "人脸",
          status: stampStatus("in", inTime, shift)
        });
      }
      const outDelta = Math.floor(rnd() * 60) - 25;
      const outTime = addMinutes(shift.workEnd, outDelta);
      const outAt = `${key} ${outTime}`;
      if (outAt <= fmt(now) && shift.workEnd !== "24:00") {
        list.push({
          id: list.length + 1,
          empCode: emp.empCode,
          name: emp.name,
          dept: emp.dept,
          punchTime: outAt,
          type: "out",
          deviceSn: deviceSnOf(emp),
          mode: "人脸",
          status: stampStatus("out", outTime, shift)
        });
      }
    });
  }
  // 今天补 6 条手工补卡记录，覆盖「忘打卡但有人补」的场景
  const todayKey = dateKey(now);
  emps.slice(0, 6).forEach((emp, i) => {
    list.push({
      id: list.length + 1,
      empCode: emp.empCode,
      name: emp.name,
      dept: emp.dept,
      punchTime: `${todayKey} ${addMinutes(shiftOf(emp).workStart, 2)}`,
      type: "in",
      deviceSn: "手工补卡",
      mode: "补卡",
      status: "fixed",
      remark: "忘带工牌，班组长确认"
    });
    void i;
  });
  return list;
}

const GLOBAL_KEY = "__CNC_ATT_STORE__";

interface AttShape {
  employees: Employee[];
  devices: Device[];
  punches: Punch[];
  punchId: number;
}

const globalScope = globalThis as any;
const store: AttShape =
  globalScope[GLOBAL_KEY] ||
  (globalScope[GLOBAL_KEY] = {
    employees: initialEmployees,
    devices: initialDevices,
    punches: buildPunches(initialEmployees),
    punchId: 100000
  });

export const employees = store.employees;
export const devices = store.devices;
export const punches = store.punches;

export function findEmployee(empCode: string) {
  return employees.find(e => e.empCode === empCode);
}

export function ensureDeviceCounts() {
  const today = dateKey(new Date());
  devices.forEach(d => {
    d.todayCount = punches.filter(
      p => p.deviceSn === d.sn && p.punchTime.startsWith(today)
    ).length;
  });
}

/** 设备上报（真实后端这里是：写流水表 + 更新设备心跳） */
export function ingest(payload: {
  deviceSn: string;
  records: Array<{
    empCode: string;
    punchTime: string;
    type?: "in" | "out";
    mode?: string;
  }>;
}) {
  const device = devices.find(d => d.sn === payload.deviceSn);
  let accepted = 0;
  payload.records.forEach(rec => {
    const emp = findEmployee(rec.empCode);
    if (!emp || emp.status !== "active") return;
    const shift = shiftOf(emp);
    const hm = rec.punchTime.slice(11, 16);
    const type =
      rec.type ||
      (minutesOf(hm) < minutesOf(shift.workEnd) - 120 ? "in" : "out");
    punches.push({
      id: ++store.punchId,
      empCode: emp.empCode,
      name: emp.name,
      dept: emp.dept,
      punchTime: rec.punchTime,
      type,
      deviceSn: payload.deviceSn,
      mode: rec.mode || "人脸",
      status: stampStatus(type, hm, shift)
    });
    accepted += 1;
  });
  if (device) {
    device.online = true;
    device.lastHeartbeat = fmt(new Date());
  }
  ensureDeviceCounts();
  return accepted;
}

/** 实时在岗：应到 / 实到 / 在岗 / 迟到 / 早退 / 未到 */
export function liveSummary() {
  ensureDeviceCounts();
  const today = dateKey(new Date());
  const nowText = fmt(new Date());
  const activeEmps = employees.filter(e => e.status === "active");
  const todayPunches = punches.filter(p => p.punchTime.startsWith(today));

  const firstIn = new Map<string, Punch>();
  const lastOut = new Map<string, Punch>();
  todayPunches.forEach(p => {
    if (p.type === "in" && !firstIn.has(p.empCode)) firstIn.set(p.empCode, p);
    if (p.type === "out") lastOut.set(p.empCode, p);
  });

  const onDuty = activeEmps.filter(e => firstIn.has(e.empCode) && !lastOut.has(e.empCode));
  const arrived = activeEmps.filter(e => firstIn.has(e.empCode));
  const late = activeEmps.filter(e => firstIn.get(e.empCode)?.status === "late");
  const early = activeEmps.filter(e => lastOut.get(e.empCode)?.status === "early");
  const absent = activeEmps.filter(e => !firstIn.has(e.empCode));

  const byDept = Array.from(new Set(activeEmps.map(e => e.dept))).map(dept => {
    const list = activeEmps.filter(e => e.dept === dept);
    return {
      dept,
      total: list.length,
      onDuty: list.filter(e => firstIn.has(e.empCode) && !lastOut.has(e.empCode))
        .length,
      arrived: list.filter(e => firstIn.has(e.empCode)).length,
      late: list.filter(e => firstIn.get(e.empCode)?.status === "late").length
    };
  });

  const recent = punches
    .filter(p => p.punchTime <= nowText)
    .slice()
    .sort((a, b) => (a.punchTime < b.punchTime ? 1 : -1))
    .slice(0, 12)
    .map(p => ({
      name: p.name,
      empCode: p.empCode,
      dept: p.dept,
      punchTime: p.punchTime,
      type: p.type,
      status: p.status,
      deviceSn: p.deviceSn
    }));

  return {
    generatedAt: nowText,
    kpi: {
      expected: activeEmps.length,
      arrived: arrived.length,
      onDuty: onDuty.length,
      late: late.length,
      early: early.length,
      absent: absent.length,
      rate: activeEmps.length
        ? Math.round((arrived.length / activeEmps.length) * 1000) / 10
        : 0,
      devicesOnline: devices.filter(d => d.online).length,
      devicesTotal: devices.length,
      todayPunches: todayPunches.length
    },
    byDept,
    onDutyList: onDuty.map(e => ({
      empCode: e.empCode,
      name: e.name,
      dept: e.dept,
      post: e.post,
      inTime: firstIn.get(e.empCode)?.punchTime.slice(11, 16) || "",
      shift: shiftOf(e).name
    })),
    absentList: absent.map(e => ({
      empCode: e.empCode,
      name: e.name,
      dept: e.dept,
      shift: shiftOf(e).name,
      workStart: shiftOf(e).workStart
    })),
    recent
  };
}

/** 打卡记录查询：按日期 / 部门 / 关键字 / 异常类型过滤 */
export function queryRecords(params: {
  date?: string;
  dept?: string;
  keyword?: string;
  status?: string;
  currentPage?: number;
  pageSize?: number;
}) {
  const date = params.date || dateKey(new Date());
  const keyword = (params.keyword || "").trim();
  let list = punches.filter(p => p.punchTime.startsWith(date));
  if (params.dept) list = list.filter(p => p.dept === params.dept);
  if (params.status) list = list.filter(p => p.status === params.status);
  if (keyword) {
    list = list.filter(
      p =>
        p.empCode.includes(keyword) ||
        p.name.includes(keyword) ||
        p.deviceSn.includes(keyword)
    );
  }
  list = list
    .slice()
    .sort((a, b) => (a.punchTime < b.punchTime ? 1 : -1));
  const currentPage = Number(params.currentPage || 1);
  const pageSize = Number(params.pageSize || 10);
  const start = (currentPage - 1) * pageSize;
  return {
    list: list.slice(start, start + pageSize),
    total: list.length,
    pageSize,
    currentPage
  };
}

/** 近 7 天出勤趋势 + 今日异常摘要 */
export function attendanceStats() {
  const activeEmps = employees.filter(e => e.status === "active");
  const now = new Date();
  const trend = [] as Array<{
    date: string;
    label: string;
    arrived: number;
    late: number;
    absent: number;
    rate: number;
  }>;
  for (let i = 6; i >= 0; i--) {
    const day = new Date(now.getTime() - i * 86400000);
    const key = dateKey(day);
    const dayPunches = punches.filter(
      p => p.punchTime.startsWith(key) && p.type === "in"
    );
    const arrived = new Set(dayPunches.map(p => p.empCode)).size;
    const late = dayPunches.filter(p => p.status === "late").length;
    trend.push({
      date: key,
      label: `${Number(key.slice(5, 7))}/${Number(key.slice(8, 10))}`,
      arrived,
      late,
      absent: Math.max(0, activeEmps.length - arrived),
      rate: activeEmps.length
        ? Math.round((arrived / activeEmps.length) * 1000) / 10
        : 0
    });
  }
  const today = dateKey(now);
  const todayIn = punches.filter(
    p => p.punchTime.startsWith(today) && p.type === "in"
  );
  return {
    trend,
    today: {
      fixed: punches.filter(
        p => p.punchTime.startsWith(today) && p.status === "fixed"
      ).length,
      late: todayIn.filter(p => p.status === "late").length,
      early: punches.filter(
        p => p.punchTime.startsWith(today) && p.status === "early"
      ).length,
      absent: Math.max(0, activeEmps.length - new Set(todayIn.map(p => p.empCode)).size)
    }
  };
}

/** 手工补卡 / 异常处理 */
export function fixRecord(payload: {
  empCode: string;
  date: string;
  time: string;
  type: "in" | "out";
  remark?: string;
}) {
  const emp = findEmployee(payload.empCode);
  if (!emp) return { ok: false, message: "员工工号不存在" };
  const punchTime = `${payload.date} ${payload.time}`;
  const exists = punches.some(
    p =>
      p.empCode === emp.empCode &&
      p.type === payload.type &&
      p.punchTime.slice(0, 10) === payload.date
  );
  if (exists) {
    return {
      ok: false,
      message: `${emp.name} ${payload.date} 已经有${payload.type === "in" ? "上班" : "下班"}打卡，不用再补`
    };
  }
  punches.push({
    id: ++store.punchId,
    empCode: emp.empCode,
    name: emp.name,
    dept: emp.dept,
    punchTime,
    type: payload.type,
    deviceSn: "手工补卡",
    mode: "补卡",
    status: "fixed",
    remark: payload.remark || "手工补卡"
  });
  ensureDeviceCounts();
  return { ok: true, message: `已为 ${emp.name} 补 ${payload.type === "in" ? "上班" : "下班"} 卡` };
}

/** 模拟「立即同步」：设备把最近没推上来的记录补推一次 */
export function syncDevice(id: number) {
  const device = devices.find(d => d.id === id);
  if (!device) return { ok: false, message: "设备不存在", count: 0 };
  if (device.status === "paused") {
    return { ok: false, message: "设备已暂停采集，先在设备管理里恢复", count: 0 };
  }
  const today = dateKey(new Date());
  const nowText = fmt(new Date());
  const activeEmps = employees.filter(e => e.status === "active");
  const picked = activeEmps
    .filter(() => rnd() < 0.12)
    .slice(0, 4);
  let count = 0;
  picked.forEach(emp => {
    const punchTime = nowText.slice(0, 11) + timeKey(new Date());
    const dup = punches.some(
      p => p.empCode === emp.empCode && p.punchTime === punchTime
    );
    if (dup || !punchTime.startsWith(today)) return;
    punches.push({
      id: ++store.punchId,
      empCode: emp.empCode,
      name: emp.name,
      dept: emp.dept,
      punchTime,
      type: "in",
      deviceSn: device.sn,
      mode: "人脸",
      status: "normal"
    });
    count += 1;
  });
  device.online = true;
  device.lastHeartbeat = nowText;
  device.todayCount += count;
  return { ok: true, message: `已从 ${device.name} 同步 ${count} 条记录`, count };
}
