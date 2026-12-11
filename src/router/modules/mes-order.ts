import { mesOrder } from "@/router/enums";

export default {
  path: "/mes",
  redirect: "/mes/workorder",
  meta: {
    icon: "ri:file-list-3-line",
    title: "订单与计划",
    rank: mesOrder
  },
  children: [
    {
      path: "/mes/workorder",
      name: "MESWorkOrder",
      component: () => import("@/views/mes/workorder/index.vue"),
      meta: {
        title: "生产工单",
        roles: [
          "admin",
          "director",
          "manager",
          "leader",
          "planner",
          "warehouse",
          "quality"
        ]
      }
    },
    {
      path: "/mes/workorder/detail/:id",
      name: "MESWorkOrderDetail",
      component: () => import("@/views/mes/workorder/detail.vue"),
      meta: {
        title: "工单详情",
        showLink: false,
        activePath: "/mes/workorder",
        roles: [
          "admin",
          "director",
          "manager",
          "leader",
          "planner",
          "warehouse",
          "quality"
        ]
      }
    },
    {
      path: "/mes/sales",
      name: "MESSalesOrder",
      component: () => import("@/views/mes/sales/index.vue"),
      meta: {
        title: "销售订单",
        roles: ["admin", "director", "manager", "planner"]
      }
    },
    {
      path: "/mes/sales/detail/:id",
      name: "MESSalesOrderDetail",
      component: () => import("@/views/mes/sales/detail.vue"),
      meta: {
        title: "销售订单详情",
        showLink: false,
        activePath: "/mes/sales",
        roles: ["admin", "director", "manager", "planner"]
      }
    },
    {
      path: "/mes/schedule",
      name: "MESSchedule",
      component: () => import("@/views/mes/schedule/index.vue"),
      meta: {
        title: "生产排程",
        roles: ["admin", "director", "manager", "planner"]
      }
    }
  ]
} satisfies RouteConfigsTable;
