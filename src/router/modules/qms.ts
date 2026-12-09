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
      component: () => import("@/views/mes/placeholder/index.vue"),
      meta: {
        title: "检验单"
      }
    },
    {
      path: "/qms/defect",
      name: "QMSDefect",
      component: () => import("@/views/mes/placeholder/index.vue"),
      meta: {
        title: "不良品处理"
      }
    },
    {
      path: "/qms/trace",
      name: "QMSTrace",
      component: () => import("@/views/mes/placeholder/index.vue"),
      meta: {
        title: "质量追溯"
      }
    }
  ]
} satisfies RouteConfigsTable;
