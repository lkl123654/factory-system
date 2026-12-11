import { qms } from "@/router/enums";

export default {
  path: "/qms",
  redirect: "/qms/inspection",
  meta: {
    icon: "ri:shield-check-line",
    title: "质量管理",
    rank: qms
  },
  children: [
    {
      path: "/qms/inspection",
      name: "QMSInspection",
      component: () => import("@/views/qms/inspection/index.vue"),
      meta: {
        title: "检验单",
        roles: [
          "admin",
          "director",
          "manager",
          "quality",
          "warehouse",
          "planner"
        ]
      }
    },
    {
      path: "/qms/defect",
      name: "QMSDefect",
      component: () => import("@/views/qms/defect/index.vue"),
      meta: {
        title: "不良品处理",
        roles: ["admin", "director", "manager", "quality"]
      }
    },
    {
      path: "/qms/trace",
      name: "QMSTrace",
      component: () => import("@/views/qms/trace/index.vue"),
      meta: {
        title: "质量追溯",
        roles: ["admin", "director", "manager", "quality", "planner"]
      }
    }
  ]
} satisfies RouteConfigsTable;
