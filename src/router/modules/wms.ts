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
        title: "入库管理"
      }
    },
    {
      path: "/wms/inbound/detail/:id",
      name: "WMSInboundDetail",
      component: () => import("@/views/wms/inbound/detail.vue"),
      meta: {
        title: "入库单详情",
        showLink: false,
        activePath: "/wms/inbound"
      }
    },
    {
      path: "/wms/outbound",
      name: "WMSOutbound",
      component: () => import("@/views/mes/placeholder/index.vue"),
      meta: {
        title: "出库管理"
      }
    },
    {
      path: "/wms/stock",
      name: "WMSStock",
      component: () => import("@/views/mes/placeholder/index.vue"),
      meta: {
        title: "库存台账"
      }
    },
    {
      path: "/wms/stocktake",
      name: "WMSStockTake",
      component: () => import("@/views/mes/placeholder/index.vue"),
      meta: {
        title: "库存盘点"
      }
    }
  ]
} satisfies RouteConfigsTable;
