import { defineFakeRoute } from "vite-plugin-fake-server/client";
import {
  nextUserId,
  roles,
  users,
  permissionsOf
} from "../mock-shared/erp-auth";

/**
 * 账号管理：与 mock/login.ts 共用 mock-shared/erp-auth 里的账号表，
 * 所以在界面上新建/改角色/停用账号，立刻会影响下一次登录。
 */
export default defineFakeRoute([
  {
    url: "/sys/user/list",
    method: "get",
    response: ({ query }) => {
      const currentPage = Number(query?.currentPage || 1);
      const pageSize = Number(query?.pageSize || 10);
      const keyword = String(query?.keyword || "").toLowerCase();
      const role = String(query?.role || "");
      const enabled = String(query?.enabled || "");
      // 一线员工不是系统账号（employee 标记），只在「考勤管理 → 员工名册」里维护
      let list = users.filter(u => !u.employee);
      if (keyword) {
        list = list.filter(
          u =>
            u.username.toLowerCase().includes(keyword) ||
            u.nickname.includes(keyword) ||
            u.phone.includes(keyword) ||
            u.dept.includes(keyword)
        );
      }
      if (role) list = list.filter(u => u.roles.includes(role));
      if (enabled) list = list.filter(u => String(u.enabled) === enabled);
      const total = list.length;
      return {
        code: 0,
        message: "操作成功",
        data: {
          list: list
            .slice((currentPage - 1) * pageSize, currentPage * pageSize)
            .map(u => ({
              id: u.id,
              username: u.username,
              nickname: u.nickname,
              phone: u.phone,
              dept: u.dept,
              roles: u.roles,
              roleNames: u.roles
                .map(key => roles.find(r => r.key === key)?.name || key)
                .join("、"),
              enabled: u.enabled,
              createdAt: u.createdAt,
              permissionCount: permissionsOf(u.roles).length
            })),
          total,
          pageSize,
          currentPage
        }
      };
    }
  },
  {
    url: "/sys/user/role-options",
    method: "get",
    response: () => ({
      code: 0,
      message: "操作成功",
      data: roles.map(r => ({ value: r.key, label: r.name }))
    })
  },
  {
    url: "/sys/user/save",
    method: "post",
    response: ({ body }) => {
      const username = String(body?.username || "").trim();
      const nickname = String(body?.nickname || "").trim();
      const roleKeys: string[] = Array.isArray(body?.roles) ? body.roles : [];
      if (!username)
        return { code: 4001, message: "请填写登录账号", data: null };
      if (!nickname) return { code: 4001, message: "请填写姓名", data: null };
      if (!roleKeys.length) {
        return { code: 4001, message: "至少选择一个角色", data: null };
      }
      if (roleKeys.some(key => !roles.find(r => r.key === key))) {
        return { code: 4001, message: "存在不存在的角色", data: null };
      }
      const duplicated = users.find(
        u => u.username === username && u.id !== Number(body?.id)
      );
      if (duplicated) {
        return { code: 4002, message: "登录账号已存在", data: null };
      }
      if (body?.id) {
        const row = users.find(u => u.id === Number(body.id));
        if (!row) return { code: 4004, message: "用户不存在", data: null };
        if (row.employee) {
          return {
            code: 4003,
            message:
              "一线员工不是系统账号，请到「考勤管理 → 员工名册」维护他的工号、班次与卡号",
            data: null
          };
        }
        if (row.username === "admin" && !roleKeys.includes("admin")) {
          return {
            code: 4003,
            message: "内置管理员必须保留系统管理员角色",
            data: null
          };
        }
        row.username = username;
        row.nickname = nickname;
        row.phone = String(body?.phone || "");
        row.dept = String(body?.dept || "");
        row.roles = roleKeys;
        row.enabled = body?.enabled !== false;
        if (body?.password) row.password = String(body.password);
        return { code: 0, message: "修改成功", data: null };
      }
      const password = String(body?.password || "");
      if (password.length < 8 || password.length > 18) {
        return { code: 4001, message: "密码长度需 8-18 位", data: null };
      }
      users.unshift({
        id: nextUserId(),
        username,
        password,
        nickname,
        phone: String(body?.phone || ""),
        dept: String(body?.dept || ""),
        roles: roleKeys,
        enabled: body?.enabled !== false,
        createdAt: new Date().toISOString().slice(0, 16).replace("T", " ")
      });
      return { code: 0, message: "新增成功", data: null };
    }
  },
  {
    url: "/sys/user/delete",
    method: "post",
    response: ({ body }) => {
      const idx = users.findIndex(u => u.id === Number(body?.id));
      if (idx < 0) return { code: 4004, message: "用户不存在", data: null };
      if (users[idx]!.username === "admin") {
        return { code: 4003, message: "内置管理员账号不允许删除", data: null };
      }
      if (users[idx]!.employee) {
        return {
          code: 4003,
          message:
            "一线员工不是系统账号，如需停用请到「考勤管理 → 员工名册」标记离职",
          data: null
        };
      }
      users.splice(idx, 1);
      return { code: 0, message: "删除成功", data: null };
    }
  },
  {
    url: "/sys/user/toggle",
    method: "post",
    response: ({ body }) => {
      const row = users.find(u => u.id === Number(body?.id));
      if (!row) return { code: 4004, message: "用户不存在", data: null };
      if (row.username === "admin") {
        return { code: 4003, message: "内置管理员账号不允许停用", data: null };
      }
      if (row.employee) {
        return {
          code: 4003,
          message:
            "一线员工不是系统账号，如需停用请到「考勤管理 → 员工名册」标记离职",
          data: null
        };
      }
      row.enabled = Boolean(body?.enabled);
      return {
        code: 0,
        message: row.enabled ? "已启用" : "已停用",
        data: null
      };
    }
  },
  {
    url: "/sys/user/reset-password",
    method: "post",
    response: ({ body }) => {
      const row = users.find(u => u.id === Number(body?.id));
      if (!row) return { code: 4004, message: "用户不存在", data: null };
      const password = String(body?.password || "");
      if (password.length < 8 || password.length > 18) {
        return { code: 4001, message: "密码长度需 8-18 位", data: null };
      }
      row.password = password;
      return { code: 0, message: "密码已重置", data: null };
    }
  }
]);
