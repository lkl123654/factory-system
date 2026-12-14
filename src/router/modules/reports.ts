import { rpt } from "@/router/enums";

export default {
  path: "/reports",
  redirect: "/reports/production",
  meta: {
    icon: "ri:bar-chart-box-line",
    title: "报表中心",
    rank: rpt,
    roles: ["admin", "director", "manager", "planner", "quality", "leader"]
  },
  children: [
    {
      path: "/reports/production",
      name: "MESReports",
      component: () => import("@/views/mes/reports/index.vue"),
      meta: {
        title: "生产月报",
        roles: ["admin", "director", "manager", "planner", "quality", "leader"]
      }
    }
  ]
} satisfies RouteConfigsTable;
