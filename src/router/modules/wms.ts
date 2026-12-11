import { wms } from "@/router/enums";

export default {
  path: "/wms",
  redirect: "/wms/inbound",
  meta: {
    icon: "ri:archive-line",
    title: "仓储管理",
    rank: wms
  },
  children: [
    {
      path: "/wms/inbound",
      name: "WMSInbound",
      component: () => import("@/views/wms/inbound/index.vue"),
      meta: {
        title: "入库管理",
        roles: [
          "admin",
          "director",
          "manager",
          "warehouse",
          "quality",
          "planner"
        ]
      }
    },
    {
      path: "/wms/inbound/detail/:id",
      name: "WMSInboundDetail",
      component: () => import("@/views/wms/inbound/detail.vue"),
      meta: {
        title: "入库单详情",
        showLink: false,
        activePath: "/wms/inbound",
        roles: [
          "admin",
          "director",
          "manager",
          "warehouse",
          "quality",
          "planner"
        ]
      }
    },
    {
      path: "/wms/outbound",
      name: "WMSOutbound",
      component: () => import("@/views/wms/outbound/index.vue"),
      meta: {
        title: "出库管理",
        roles: ["admin", "director", "manager", "warehouse", "planner"]
      }
    },
    {
      path: "/wms/outbound/detail/:id",
      name: "WMSOutboundDetail",
      component: () => import("@/views/wms/outbound/detail.vue"),
      meta: {
        title: "出库单详情",
        showLink: false,
        activePath: "/wms/outbound",
        roles: ["admin", "director", "manager", "warehouse", "planner"]
      }
    },
    {
      path: "/wms/stock",
      name: "WMSStock",
      component: () => import("@/views/wms/stock/index.vue"),
      meta: {
        title: "库存台账",
        roles: ["admin", "director", "manager", "warehouse", "planner"]
      }
    },
    {
      path: "/wms/stocktake",
      name: "WMSStockTake",
      component: () => import("@/views/wms/stocktake/index.vue"),
      meta: {
        title: "库存盘点",
        roles: ["admin", "warehouse"]
      }
    },
    {
      path: "/wms/stocktake/detail/:id",
      name: "WMSStockTakeDetail",
      component: () => import("@/views/wms/stocktake/detail.vue"),
      meta: {
        title: "盘点单详情",
        showLink: false,
        activePath: "/wms/stocktake",
        roles: ["admin", "warehouse"]
      }
    }
  ]
} satisfies RouteConfigsTable;
