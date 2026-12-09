import { defineFakeRoute } from "vite-plugin-fake-server/client";
import {
  nextRoleId,
  permissionCatalog,
  roles,
  users
} from "../mock-shared/erp-auth";

/**
 * 角色管理：角色 = 一组权限码，用户勾选角色后权限码自动汇总（见 mock-shared/erp-auth）。
 * 内置角色（admin）不允许改 key 或删除，避免把系统锁死。
 */
export default defineFakeRoute([
  {
    url: "/sys/role/list",
    method: "get",
    response: ({ query }) => {
      const currentPage = Number(query?.currentPage || 1);
      const pageSize = Number(query?.pageSize || 20);
      const keyword = String(query?.keyword || "").toLowerCase();
      let list = roles.slice();
      if (keyword) {
        list = list.filter(
          r =>
            r.name.toLowerCase().includes(keyword) ||
            r.key.toLowerCase().includes(keyword)
        );
      }
      const total = list.length;
      return {
        code: 0,
        message: "操作成功",
        data: {
          list: list
            .slice((currentPage - 1) * pageSize, currentPage * pageSize)
            .map(r => ({
              ...r,
              userCount: users.filter(u => u.roles.includes(r.key)).length,
              permissionCount: r.permissions.includes("*:*:*")
                ? "全部"
                : r.permissions.length
            })),
          total,
          pageSize,
          currentPage
        }
      };
    }
  },
  {
    url: "/sys/role/permission-catalog",
    method: "get",
    response: () => ({ code: 0, message: "操作成功", data: permissionCatalog })
  },
  {
    url: "/sys/role/save",
    method: "post",
    response: ({ body }) => {
      const name = String(body?.name || "").trim();
      const key = String(body?.key || "").trim();
      const permissions: string[] = Array.isArray(body?.permissions)
        ? body.permissions
        : [];
      if (!name) return { code: 4001, message: "请填写角色名称", data: null };
      if (!key) return { code: 4001, message: "请填写角色标识", data: null };
      if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(key)) {
        return {
          code: 4001,
          message: "角色标识只能是字母开头的字母/数字/下划线/中划线",
          data: null
        };
      }
      if (!permissions.length) {
        return { code: 4001, message: "至少勾选一个权限", data: null };
      }
      const duplicated = roles.find(
        r => r.key === key && r.id !== Number(body?.id)
      );
      if (duplicated) {
        return { code: 4002, message: "角色标识已存在", data: null };
      }
      if (body?.id) {
        const row = roles.find(r => r.id === Number(body.id));
        if (!row) return { code: 4004, message: "角色不存在", data: null };
        if (row.builtin && key !== row.key) {
          return {
            code: 4003,
            message: "内置角色的标识不允许修改",
            data: null
          };
        }
        row.name = name;
        row.description = String(body?.description || "");
        row.permissions = permissions;
        if (!row.builtin) row.key = key;
        return { code: 0, message: "修改成功", data: null };
      }
      roles.push({
        id: nextRoleId(),
        key,
        name,
        description: String(body?.description || ""),
        permissions,
        builtin: false,
        createdAt: new Date().toISOString().slice(0, 16).replace("T", " ")
      });
      return { code: 0, message: "新增成功", data: null };
    }
  },
  {
    url: "/sys/role/delete",
    method: "post",
    response: ({ body }) => {
      const idx = roles.findIndex(r => r.id === Number(body?.id));
      if (idx < 0) return { code: 4004, message: "角色不存在", data: null };
      const row = roles[idx]!;
      if (row.builtin) {
        return { code: 4003, message: "内置角色不允许删除", data: null };
      }
      const inUse = users.filter(u => u.roles.includes(row.key));
      if (inUse.length) {
        return {
          code: 4003,
          message: `该角色还有 ${inUse.length} 个用户在用，先改掉这些用户的角色`,
          data: null
        };
      }
      roles.splice(idx, 1);
      return { code: 0, message: "删除成功", data: null };
    }
  }
]);
