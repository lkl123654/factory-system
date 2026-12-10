/**
 * 质量模块的共享内存账（检验单、不良品单）。
 *
 * 与 erp-store / mes-store 一样挂到 globalThis：vite-plugin-fake-server 用 esbuild
 * 逐文件打包，每个 mock 文件里的模块级数组都是各一份副本，只有挂全局才共享。
 * 检验单要被「不良品处理」和「质量追溯」读到，所以必须放这里。
 */
const INSPECTION_KEY = "__CNC_INSPECTION_STORE__";
const DEFECT_KEY = "__CNC_DEFECT_STORE__";

const globalScope = globalThis as any;

function holderOf(key: string, seed: any[]) {
  if (!globalScope[key]) globalScope[key] = { rows: seed };
  return globalScope[key];
}

/** 检验单初始化：mock/qms-inspection.ts 建数组时调用一次 */
export function registerInspections(rows: any[]): any[] {
  return holderOf(INSPECTION_KEY, rows).rows;
}

export function inspectionRows(): any[] {
  return globalScope[INSPECTION_KEY]?.rows || [];
}

/** 不良品单初始化 */
export function registerDefects(rows: any[]): any[] {
  return holderOf(DEFECT_KEY, rows).rows;
}

export function defectRows(): any[] {
  return globalScope[DEFECT_KEY]?.rows || [];
}

export function findDefect(id: number | string) {
  return defectRows().find(item => item.id === Number(id));
}

export function nextDefectId() {
  return (
    defectRows().reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) +
    1
  );
}
