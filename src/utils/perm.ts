import { useUserStoreHook } from "@/store/modules/user";

/**
 * 按钮级权限判断。
 *
 * 为什么不用模板自带的 v-auth：模板的 getAuths() 取的是「当前路由 meta.auths」，
 * 那是给「后端下发按钮权限」场景准备的，登录接口返回的 permissions 并不会进 meta，
 * 所以这里直接读 userStore.permissions（登录时由 /login 返回）。
 *
 * 规则：
 * 1) `*:*:*` 超级权限全部放行；
 * 2) 精确匹配权限码；
 * 3) 支持 `域:模块:*` 通配，例如 `wms:inbound:*` 覆盖 `wms:inbound:audit`。
 */
export function hasPerm(code: string | string[]): boolean {
  const codes = Array.isArray(code) ? code : [code];
  const permissions = useUserStoreHook().permissions ?? [];
  if (permissions.includes("*:*:*")) return true;
  return codes.some(item => {
    if (permissions.includes(item)) return true;
    const parts = item.split(":");
    if (parts.length >= 3) {
      return permissions.includes(`${parts[0]}:${parts[1]}:*`);
    }
    return false;
  });
}

/** 任一满足即可（用于「编辑 or 删除至少一个」这类场景） */
export function hasAnyPerm(codes: string[]): boolean {
  return codes.some(code => hasPerm(code));
}
