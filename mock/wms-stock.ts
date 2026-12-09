import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { queryMoves, queryStock, stockStats } from "../mock-shared/erp-store";

/**
 * 库存台账：不维护自己的数据，全部读 mock-shared/erp-store 里的共享账，
 * 所以「入库审核 → 台账增加」「出库审核 → 台账减少」是同一份数据在动。
 */
export default defineFakeRoute([
  {
    url: "/wms/stock/list",
    method: "get",
    response: ({ query }) => {
      const currentPage = Number(query?.currentPage || 1);
      const pageSize = Number(query?.pageSize || 10);
      const list = queryStock({
        keyword: String(query?.keyword || ""),
        warehouse: String(query?.warehouse || ""),
        lowOnly: String(query?.lowOnly || "") === "true"
      });
      return {
        code: 0,
        message: "操作成功",
        data: {
          list: list.slice(
            (currentPage - 1) * pageSize,
            currentPage * pageSize
          ),
          total: list.length,
          pageSize,
          currentPage
        }
      };
    }
  },
  {
    url: "/wms/stock/stats",
    method: "get",
    response: () => ({ code: 0, message: "操作成功", data: stockStats() })
  },
  {
    url: "/wms/stock/moves",
    method: "get",
    response: ({ query }) => {
      const list = queryMoves({
        materialCode: String(query?.materialCode || ""),
        batchNo: String(query?.batchNo || ""),
        warehouse: String(query?.warehouse || "")
      });
      return { code: 0, message: "操作成功", data: list };
    }
  }
]);
