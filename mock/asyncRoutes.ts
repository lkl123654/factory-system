// 模拟后端动态生成路由
// 说明：本系统（CNC 车间管理）的菜单全部写在前端静态路由里
// （src/router/modules/*.ts 通过 import.meta.glob 自动收集），
// 所以这里直接返回空数组，前端会自动回退到静态菜单，
// 原版的「系统管理 / 系统监控 / 权限管理 / 外部页面 / 标签页操作」等演示菜单就不会出现。
// 真实后端也照此处理：/get-async-routes 返回 { code: 0, message: "ok", data: [] } 即可。
import { defineFakeRoute } from "vite-plugin-fake-server/client";

export default defineFakeRoute([
  {
    url: "/get-async-routes",
    method: "get",
    response: () => {
      return {
        code: 0,
        message: "操作成功",
        data: []
      };
    }
  }
]);
