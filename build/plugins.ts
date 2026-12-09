import vue from "@vitejs/plugin-vue";
import svgLoader from "vite-svg-loader";
import Icons from "unplugin-icons/vite";
import type { PluginOption } from "vite";
import { pathResolve } from "./utils.ts";
import { viteBuildInfo } from "./info.ts";
import vueJsx from "@vitejs/plugin-vue-jsx";
import tailwindcss from "@tailwindcss/vite";
import removeNoMatch from "vite-plugin-router-warn";
import { configCompressPlugin } from "./compress.ts";
import { visualizer } from "rollup-plugin-visualizer";
import VueI18nPlugin from "@intlify/unplugin-vue-i18n/vite";
import { codeInspectorPlugin } from "code-inspector-plugin";
import { vitePluginFakeServer } from "vite-plugin-fake-server";

export async function getPluginsList(
  VITE_CDN: boolean,
  VITE_COMPRESSION: ViteCompression,
  VITE_USE_MOCK = false
): Promise<PluginOption[]> {
  const lifecycle = process.env.npm_lifecycle_event;
  return [
    tailwindcss(),
    vue({
      template: {
        compilerOptions: {
          isCustomElement: tag => tag === "deep-chat"
        }
      }
    }),
    // jsx、tsx语法支持
    vueJsx(),
    VueI18nPlugin({
      include: [pathResolve("../locales/**")]
    }),
    /**
     * 在页面上按住组合键时，鼠标在页面移动即会在 DOM 上出现遮罩层并显示相关信息，点击一下将自动打开 IDE 并将光标定位到元素对应的代码位置
     * Mac 默认组合键 Option + Shift
     * Windows 默认组合键 Alt + Shift
     * 更多用法看 https://inspector.fe-dev.cn/guide/start.html
     */
    codeInspectorPlugin({
      bundler: "vite",
      hideConsole: true
    }),
    viteBuildInfo(),
    /**
     * 开发环境下移除非必要的vue-router动态路由警告No match found for location with path
     * 非必要具体看 https://github.com/vuejs/router/issues/521 和 https://github.com/vuejs/router/issues/359
     * vite-plugin-router-warn只在开发环境下启用，只处理vue-router文件并且只在服务启动或重启时运行一次，性能消耗可忽略不计
     */
    removeNoMatch(),
    // mock支持：VITE_USE_MOCK=true 时才加载 mock 目录里的假接口
    // 接入真实后端后把 .env 里的 VITE_USE_MOCK 改成 false，这个插件就不会被注册
    VITE_USE_MOCK
      ? vitePluginFakeServer({
          logger: false,
          include: "mock",
          infixName: false,
          enableDev: true,
          // 生产构建绝不打包假接口
          enableProd: false
        })
      : null,
    // svg组件化支持
    svgLoader(),
    // 自动按需加载图标
    Icons({
      compiler: "vue3",
      scale: 1
    }),
    VITE_CDN ? (await import("./cdn.ts")).cdn : null,
    configCompressPlugin(VITE_COMPRESSION),
    // 线上环境删除 console
    // 不用 vite-plugin-remove-console：它的 external 是「绝对路径精确比对」，
    // 而项目路径含中文时它内部不做反斜杠归一化，Windows 下永远匹配不上，
    // 结果把 `console && console.log(err)` 截成 `console && ;` 导致打包语法错误。
    removeConsolePlugin(),
    // 打包分析
    lifecycle === "report"
      ? visualizer({ open: true, brotliSize: true, filename: "report.html" })
      : (null as any)
  ];
}

/**
 * 线上环境删除 console
 * 只删除「整行就是一条 console 语句」的情况，避免把 `a && console.log(b)` 这类表达式截断成语法错误；
 * 同时跳过 iconfont 这类第三方脚本（源码里是 `console && console.log(err)`，被删会直接报错）。
 */
function removeConsolePlugin(): PluginOption {
  const pattern = /^[ \t]*console\.(log|debug|info)\(.*\);[ \t]*\r?\n?/gm;
  return {
    name: "local:remove-console",
    apply: "build",
    enforce: "post",
    transform(code, id) {
      const file = id.split("?")[0];
      if (file.includes("iconfont")) return null;
      if (!/\.(vue|js|jsx|ts|tsx)$/.test(file)) return null;
      return { code: code.replace(pattern, ""), map: null };
    }
  };
}
