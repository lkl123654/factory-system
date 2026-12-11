import { sysAdmin } from "@/router/enums";

export default {
  path: "/system",
  redirect: "/system/account",
  meta: {
    icon: "ri:settings-3-line",
    title: "系统管理",
    rank: sysAdmin,
    roles: ["admin", "hr"]
  },
  children: [
    {
      path: "/system/account",
      name: "SysAccount",
      component: () => import("@/views/system/account/index.vue"),
      meta: {
        title: "用户管理",
        roles: ["admin", "hr"]
      }
    },
    {
      path: "/system/permission",
      name: "SysPermission",
      component: () => import("@/views/system/permission/index.vue"),
      meta: {
        title: "角色权限",
        roles: ["admin"]
      }
    }
  ]
} satisfies RouteConfigsTable;
