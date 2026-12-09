import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { registerWorkOrders } from "../mock-shared/mes-store";

/**
 * 演示数据生成器：用固定种子，保证每次刷新数据一致。
 * 字段与 src/views/mes/workorder/utils/types.ts 一一对应，接入真实后端时整文件删除即可。
 */
function createRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const rand = createRandom(20260101);
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)]!;
const int = (min: number, max: number) =>
  Math.floor(rand() * (max - min + 1)) + min;

const customers = [
  { name: "苏州恒力精密", order: "SO" },
  { name: "宁波华翔机械", order: "SO" },
  { name: "宁德时代结构件", order: "CATL" },
  { name: "无锡威孚高科", order: "WF" },
  { name: "常州光洋轴承", order: "GY" },
  { name: "上海瑞玛工业", order: "RM" },
  { name: "深圳汇川技术", order: "INV" }
];

const products = [
  {
    code: "AL6061-1024",
    name: "6061 铝板安装支架",
    material: "6061-T6",
    drawing: "DWG-AL-1024"
  },
  {
    code: "AL7075-2031",
    name: "7075 铝盒体上盖",
    material: "7075-T651",
    drawing: "DWG-AL-2031"
  },
  {
    code: "SS304-3110",
    name: "304 不锈钢法兰盘",
    material: "SUS304",
    drawing: "DWG-SS-3110"
  },
  {
    code: "ST45-4022",
    name: "45# 钢传动轴",
    material: "45#",
    drawing: "DWG-ST-4022"
  },
  {
    code: "CU62-5108",
    name: "H62 铜接头",
    material: "H62",
    drawing: "DWG-CU-5108"
  },
  {
    code: "POM-6020",
    name: "POM 耐磨滑块",
    material: "POM-C",
    drawing: "DWG-PM-6020"
  },
  {
    code: "TI64-7033",
    name: "TC4 钛合金接头",
    material: "TC4",
    drawing: "DWG-TI-7033"
  }
];

const machines = [
  "CNC-01",
  "CNC-02",
  "CNC-03",
  "CNC-04",
  "CNC-05",
  "TURN-01",
  "TURN-02",
  "GRIND-01"
];

const operators = ["张伟", "李强", "王建国", "刘洋", "陈斌", "赵磊"];

const routeTemplates = [
  { name: "下料", machineType: "锯床", program: "" },
  { name: "CNC 粗铣", machineType: "加工中心", program: "MILL" },
  { name: "CNC 精铣", machineType: "加工中心", program: "MILL" },
  { name: "CNC 车削", machineType: "数控车", program: "TURN" },
  { name: "磨削", machineType: "磨床", program: "GRIND" },
  { name: "去毛刺", machineType: "手工", program: "" },
  { name: "清洗", machineType: "清洗机", program: "" },
  { name: "终检", machineType: "质检", program: "" }
];

const stopReasons = [
  "正常换刀",
  "等料",
  "设备故障",
  "待程序",
  "首件待检",
  "计划停机保养"
];

const defectCodes = [
  "D01-尺寸超差",
  "D02-表面划伤",
  "D03-螺纹不良",
  "D04-同轴度超差",
  "D05-毛刺未清",
  "D06-装夹变形"
];

const statusPool = [
  "draft",
  "issued",
  "dispatched",
  "producing",
  "producing",
  "finished",
  "stocked",
  "closed"
] as const;

function pad(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

function buildWorkOrder(index: number) {
  const customer = pick(customers);
  const product = pick(products);
  const status = statusPool[index % statusPool.length]!;
  const qty = int(1, 12) * 50;
  const routeCount = int(3, 6);
  const startMonth = int(10, 12);
  const startDay = int(1, 26);
  const planStart = `2026-${pad(startMonth)}-${pad(startDay)}`;
  const planEnd = `2026-${pad(startMonth)}-${pad(Math.min(startDay + int(2, 7), 28))}`;

  const routes = Array.from({ length: routeCount }, (_, i) => {
    const tpl = routeTemplates[(i + index) % routeTemplates.length]!;
    const machine =
      tpl.machineType === "加工中心" ||
      tpl.machineType === "数控车" ||
      tpl.machineType === "磨床"
        ? pick(machines)
        : tpl.machineType;
    return {
      seq: i + 1,
      name: tpl.name,
      machineType: tpl.machineType,
      machine,
      programNo: tpl.program ? `${tpl.program}-${product.code}` : "",
      programVersion: tpl.program ? `V1.${int(0, 4)}` : "",
      hours: Number((int(5, 60) / 10).toFixed(1)),
      outsourced: tpl.name === "磨削" && index % 5 === 0
    };
  });

  let finishedQty = 0;
  let defectQty = 0;
  const reports: any[] = [];

  if (status === "producing") {
    finishedQty = Math.floor(qty * (int(20, 80) / 100));
  } else if (
    status === "finished" ||
    status === "stocked" ||
    status === "closed"
  ) {
    finishedQty = qty - int(0, 2);
  }

  const reportCount =
    status === "producing"
      ? int(2, 5)
      : status === "draft" || status === "issued"
        ? 0
        : int(3, 6);

  for (let i = 0; i < reportCount; i++) {
    const route = routes[i % routes.length]!;
    const okQty = Math.max(
      1,
      Math.round(finishedQty / Math.max(reportCount, 1))
    );
    const ngQty = i === 0 && index % 4 === 0 ? int(1, 4) : 0;
    defectQty += ngQty;
    reports.push({
      id: index * 100 + i + 1,
      time: `${planStart} ${pad(int(8, 20))}:${pad(int(0, 59))}`,
      routeName: route.name,
      machine: route.machine,
      operator: pick(operators),
      okQty,
      ngQty,
      scrapQty: ngQty > 0 ? 1 : 0,
      hours: Number((int(5, 40) / 10).toFixed(1)),
      stopReason: ngQty > 0 ? pick(stopReasons) : "正常换刀",
      defectCode: ngQty > 0 ? pick(defectCodes) : "-"
    });
  }

  return {
    id: index + 1,
    orderNo: `WO2026${pad(int(1, 12))}${pad(index + 1)}`,
    customerOrderNo: `${customer.order}-2026${pad(int(1, 60))}`,
    customer: customer.name,
    productCode: product.code,
    productName: product.name,
    drawingNo: product.drawing,
    material: product.material,
    qty,
    finishedQty,
    defectQty,
    status,
    priority: index % 9 === 0 ? "high" : index % 4 === 0 ? "low" : "normal",
    planStart,
    planEnd,
    actualStart:
      status === "draft" || status === "issued" ? "" : `${planStart} 08:30`,
    actualEnd: ["finished", "stocked", "closed"].includes(status)
      ? `${planEnd} 17:20`
      : "",
    machine: routes[1]?.machine ?? routes[0]?.machine ?? "CNC-01",
    owner: pick(operators),
    remark:
      status === "draft"
        ? "待工程确认程序版本"
        : index % 6 === 0
          ? "客户要求全尺寸报告，需附首件检测记录"
          : "",
    routes,
    reports
  };
}

// 挂到 globalThis 上，报工 mock 才能把完工数量写回来（见 mock-shared/mes-store.ts）
export const workOrders = registerWorkOrders(
  Array.from({ length: 36 }, (_, i) => buildWorkOrder(i))
);

export default defineFakeRoute([
  {
    url: "/mes/workorder/list",
    method: "get",
    response: ({ query }) => {
      const {
        keyword = "",
        status = "",
        priority = "",
        currentPage = 1,
        pageSize = 10
      } = query;
      let list = workOrders;
      if (keyword) {
        const k = String(keyword).toLowerCase();
        list = list.filter(
          r =>
            r.orderNo.toLowerCase().includes(k) ||
            r.customerOrderNo.toLowerCase().includes(k) ||
            r.customer.toLowerCase().includes(k) ||
            r.productName.toLowerCase().includes(k) ||
            r.productCode.toLowerCase().includes(k)
        );
      }
      if (status) list = list.filter(r => r.status === status);
      if (priority) list = list.filter(r => r.priority === priority);
      const total = list.length;
      const start = (Number(currentPage) - 1) * Number(pageSize);
      return {
        code: 0,
        message: "操作成功",
        data: {
          list: list.slice(start, start + Number(pageSize)),
          total,
          pageSize: Number(pageSize),
          currentPage: Number(currentPage)
        }
      };
    }
  },
  {
    url: "/mes/workorder/detail",
    method: "get",
    response: ({ query }) => {
      const row = workOrders.find(r => r.id === Number(query.id));
      if (!row) return { code: 4004, message: "工单不存在", data: null };
      return { code: 0, message: "操作成功", data: row };
    }
  },
  {
    url: "/mes/workorder/save",
    method: "post",
    response: ({ body }) => {
      if (body?.id) {
        const row = workOrders.find(r => r.id === Number(body.id));
        if (!row) return { code: 4004, message: "工单不存在", data: null };
        if (["finished", "stocked", "closed"].includes(row.status)) {
          return {
            code: 4008,
            message: "已完工/已入库的工单不能再修改，如需调整请新建工单",
            data: null
          };
        }
        const nextQty = Number(body.qty ?? row.qty);
        if (nextQty < Number(row.finishedQty || 0)) {
          return {
            code: 4009,
            message: `计划数量不能小于已完工数量 ${row.finishedQty}，请先处理已报工记录`,
            data: null
          };
        }
        Object.assign(row, body, { id: row.id, qty: nextQty });
        return { code: 0, message: "修改成功", data: null };
      }
      const id = workOrders.reduce((m, r) => Math.max(m, r.id), 0) + 1;
      const routes = Array.isArray(body.routes)
        ? body.routes.map((r, i) => ({ ...r, seq: i + 1 }))
        : [];
      workOrders.unshift({
        ...body,
        id,
        orderNo: `WO2026${pad(int(1, 12))}${pad(id)}`,
        material: "",
        qty: Number(body.qty),
        finishedQty: 0,
        defectQty: 0,
        status: "draft",
        actualStart: "",
        actualEnd: "",
        machine: body.machine || routes[0]?.machine || "",
        routes,
        reports: []
      } as any);
      return { code: 0, message: "新增成功", data: null };
    }
  },
  {
    url: "/mes/workorder/delete",
    method: "post",
    response: ({ body }) => {
      const row = workOrders.find(r => r.id === Number(body?.id));
      if (!row) return { code: 4004, message: "工单不存在", data: null };
      if (row.status !== "draft") {
        const statusLabel: Record<string, string> = {
          issued: "已下达",
          dispatched: "已派工",
          producing: "生产中",
          finished: "已完工",
          stocked: "已入库",
          closed: "已关闭"
        };
        return {
          code: 4010,
          message: `只有草稿工单可以删除，当前状态是「${
            statusLabel[row.status] || row.status
          }」，已下达的工单请走关闭流程`,
          data: null
        };
      }
      const idx = workOrders.findIndex(r => r.id === row.id);
      workOrders.splice(idx, 1);
      return { code: 0, message: "删除成功", data: null };
    }
  }
]);
