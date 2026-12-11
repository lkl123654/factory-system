import { mesExecution } from "@/router/enums";

export default {
  path: "/mes-execution",
  redirect: "/mes-execution/report",
  meta: {
    icon: "ep:monitor",
    title: "生产执行",
    rank: mesExecution
  },
  children: [
    {
      path: "/mes-execution/report",
      name: "MESReport",
      component: () => import("@/views/mes/report/index.vue"),
      meta: {
        title: "车间报工",
        keepAlive: true,
        roles: ["admin", "director", "manager", "leader", "planner", "quality"]
      }
    },
    {
      path: "/mes-execution/board",
      name: "MESBoard",
      component: () => import("@/views/mes/board/index.vue"),
      meta: {
        title: "工单看板",
        roles: ["admin", "director", "manager", "leader", "planner", "quality"]
      }
    },
    {
      path: "/mes-execution/shift",
      name: "MESShift",
      component: () => import("@/views/mes/placeholder/index.vue"),
      meta: {
        title: "交接班记录",
        roles: ["admin", "director", "manager", "leader", "planner"]
      }
    },
    {
      path: "/mes-execution/picking",
      name: "MESPicking",
      component: () => import("@/views/mes/placeholder/index.vue"),
      meta: {
        title: "车间领料",
        roles: [
          "admin",
          "director",
          "manager",
          "leader",
          "planner",
          "warehouse"
        ]
      }
    }
  ]
} satisfies RouteConfigsTable;
