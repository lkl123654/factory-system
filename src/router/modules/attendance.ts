import { att } from "@/router/enums";

export default {
  path: "/attendance",
  redirect: "/attendance/live",
  meta: {
    icon: "ri:fingerprint-line",
    title: "考勤管理",
    rank: att,
    roles: ["admin", "hr", "director", "manager", "leader"]
  },
  children: [
    {
      path: "/attendance/live",
      name: "AttLive",
      component: () => import("@/views/attendance/live/index.vue"),
      meta: {
        title: "实时在岗",
        icon: "ri:user-follow-line",
        roles: ["admin", "hr", "director", "manager", "leader"]
      }
    },
    {
      path: "/attendance/record",
      name: "AttRecord",
      component: () => import("@/views/attendance/record/index.vue"),
      meta: {
        title: "打卡记录",
        icon: "ri:calendar-check-line",
        roles: ["admin", "hr", "director", "manager", "leader"]
      }
    },
    {
      path: "/attendance/device",
      name: "AttDevice",
      component: () => import("@/views/attendance/device/index.vue"),
      meta: {
        title: "考勤设备",
        icon: "ri:router-line",
        roles: ["admin", "hr", "director", "manager"]
      }
    },
    {
      path: "/attendance/employee",
      name: "AttEmployee",
      component: () => import("@/views/attendance/employee/index.vue"),
      meta: {
        title: "员工名册",
        icon: "ri:team-line",
        roles: ["admin", "hr", "director", "manager", "leader"]
      }
    }
  ]
} satisfies RouteConfigsTable;
