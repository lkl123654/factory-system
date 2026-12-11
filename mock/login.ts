// 登录：按 mock-shared/erp-auth 里的账号表校验用户名 + 密码，并汇总角色权限
//
// 两条硬规则（对应车间的实际管理方式）：
//   1. 一线员工不开放系统登录 —— 他们只在花名册和考勤机里，打卡由设备采集，
//      生产数据由班组长代报。登录时给明确提示，而不是让人反复试密码。
//   2. 账号必须至少有一个角色，没有角色的账号进不来（避免漏配权限变成"万能账号"）。
import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { findUser, permissionsOf } from "../mock-shared/erp-auth";

const avatarMap: Record<string, string> = {
  admin: "https://avatars.githubusercontent.com/u/44761321",
  planner01: "https://avatars.githubusercontent.com/u/52823142",
  leader01: "https://avatars.githubusercontent.com/u/20000005",
  store01: "https://avatars.githubusercontent.com/u/20000002",
  qc01: "https://avatars.githubusercontent.com/u/20000003",
  manager01: "https://avatars.githubusercontent.com/u/20000006",
  director01: "https://avatars.githubusercontent.com/u/20000007",
  hr01: "https://avatars.githubusercontent.com/u/20000008"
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
      // 演示环境：密码明文比对，真实后端务必改成 bcrypt/argon2 校验
      if (user.password !== String(body?.password || "")) {
        return { code: 1001, message: "用户名或密码错误", data: null };
      }
      if (user.employee) {
        return {
          code: 1003,
          message:
            "一线员工不开放系统登录：考勤由打卡机自动采集，生产数据请找班组长代报",
          data: null
        };
      }
      if (!user.enabled) {
        return {
          code: 1002,
          message: "该账号已停用，请联系管理员",
          data: null
        };
      }
      if (!user.roles.length) {
        return {
          code: 1004,
          message: "该账号还没分配角色，请联系管理员",
          data: null
        };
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
