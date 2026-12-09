// 登录：按 mock-shared/erp-auth 里的账号表校验用户名 + 密码，并汇总角色权限
import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { findUser, permissionsOf } from "../mock-shared/erp-auth";

const avatarMap: Record<string, string> = {
  admin: "https://avatars.githubusercontent.com/u/44761321",
  planner01: "https://avatars.githubusercontent.com/u/52823142",
  worker01: "https://avatars.githubusercontent.com/u/20000001",
  store01: "https://avatars.githubusercontent.com/u/20000002",
  qc01: "https://avatars.githubusercontent.com/u/20000003",
  guest: "https://avatars.githubusercontent.com/u/20000004"
};

export default defineFakeRoute([
  {
    url: "/login",
    method: "post",
    response: ({ body }) => {
      const user = findUser(String(body?.username || ""));
      if (!user) {
        return { code: 1001, message: "用户名或密码错误", data: null };
      }
      if (!user.enabled) {
        return {
          code: 1002,
          message: "该账号已停用，请联系管理员",
          data: null
        };
      }
      // 演示环境：密码明文比对，真实后端务必改成 bcrypt/argon2 校验
      if (user.password !== String(body?.password || "")) {
        return { code: 1001, message: "用户名或密码错误", data: null };
      }
      const roleKeys = user.roles.slice();
      return {
        code: 0,
        message: "操作成功",
        data: {
          avatar: avatarMap[user.username] || "",
          username: user.username,
          nickname: user.nickname,
          roles: roleKeys,
          permissions: permissionsOf(roleKeys),
          accessToken: `eyJhbGciOiJIUzUxMiJ9.${user.username}`,
          refreshToken: `eyJhbGciOiJIUzUxMiJ9.${user.username}Refresh`,
          expires: "2030/10/30 00:00:00"
        }
      };
    }
  }
]);
