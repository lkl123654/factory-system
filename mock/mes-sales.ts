import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { nowText } from "../mock-shared/erp-store";
import { workOrderRows } from "../mock-shared/mes-store";

/** 销售订单：客户下单 → 确认 → 转生产工单 → 排产。转单之后这条订单才算真正进入车间 */
export type SalesStatus =
  "draft" | "confirmed" | "scheduled" | "producing" | "done" | "void";

export const salesStatusLabel: Record<SalesStatus, string> = {
  draft: "草稿",
  confirmed: "已确认",
  scheduled: "已排产",
  producing: "生产中",
  done: "已完结",
  void: "已作废"
};

interface SalesItem {
  productCode: string;
  productName: string;
  spec: string;
  drawingNo: string;
  material: string;
  qty: number;
  unit: string;
  price: number;
  amount: number;
  deliveredQty: number;
  workOrderNo: string;
}

interface SalesOrder {
  id: number;
  orderNo: string;
  customer: string;
  contact: string;
  customerPo: string;
  orderDate: string;
  deliveryDate: string;
  salesman: string;
  status: SalesStatus;
  items: SalesItem[];
  totalQty: number;
  totalAmount: number;
  remark: string;
  createdAt: string;
  doneQty: number;
}

const customers = [
  { name: "无锡威孚高科", contact: "赵工", prefix: "WF" },
  { name: "常州光洋轴承", contact: "王经理", prefix: "GY" },
  { name: "宁德时代结构件", contact: "陈工", prefix: "CATL" },
  { name: "深圳汇川技术", contact: "周工", prefix: "INV" },
  { name: "苏州恒力精密", contact: "孙主管", prefix: "SO" },
  { name: "宁波华翔机械", contact: "吴工", prefix: "NB" },
  { name: "昆山精密五金", contact: "郑经理", prefix: "KS" },
  { name: "上海瑞玛工业", contact: "刘工", prefix: "RM" }
];

const products = [
  {
    code: "AL6061-1024",
    name: "6061 铝板安装支架",
    spec: "30×120×180",
    drawing: "DWG-AL-1024",
    material: "6061-T6"
  },
  {
    code: "AL7075-2031",
    name: "7075 铝盒体上盖",
    spec: "40×90×160",
    drawing: "DWG-AL-2031",
    material: "7075-T651"
  },
  {
    code: "SS304-3110",
    name: "304 不锈钢法兰盘",
    spec: "Φ120×18",
    drawing: "DWG-SS-3110",
    material: "SUS304"
  },
  {
    code: "ST45-4022",
    name: "45# 钢传动轴",
    spec: "Φ28×240",
    drawing: "DWG-ST-4022",
    material: "45#"
  },
  {
    code: "CU62-5108",
    name: "H62 铜接头",
    spec: "Φ22×60",
    drawing: "DWG-CU-5108",
    material: "H62"
  },
  {
    code: "POM-6020",
    name: "POM 耐磨滑块",
    spec: "20×40×90",
    drawing: "DWG-PM-6020",
    material: "POM-C"
  }
];

const salesmen = ["陈计划", "李业务", "周业务"];

const GLOBAL_KEY = "__CNC_SALES_STORE__";

interface SalesStore {
  rows: SalesOrder[];
  seq: number;
}

const scope = globalThis as any;

function pad(value: number, size = 2) {
  return String(value).padStart(size, "0");
}

function createRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildOrder(index: number): SalesOrder {
  const random = createRandom(20261212 + index * 37);
  const int = (min: number, max: number) =>
    Math.floor(random() * (max - min + 1)) + min;

  // 客户、业务员、产品按序号轮转，避免随机抽样抽出一堆同名客户
  const customer = customers[index % customers.length];
  const salesman = salesmen[index % salesmen.length];
  const itemCount = (index % 3) + 1;
  const items: SalesItem[] = [];
  const used = new Set<string>();

  for (let i = 0; i < itemCount; i += 1) {
    const product = products[(index * 2 + i) % products.length];
    if (used.has(product.code)) continue;
    used.add(product.code);
    const qty = int(20, 600);
    const price = int(18, 320);
    items.push({
      productCode: product.code,
      productName: product.name,
      spec: product.spec,
      drawingNo: product.drawing,
      material: product.material,
      qty,
      unit: "件",
      price,
      amount: qty * price,
      deliveredQty: 0,
      workOrderNo: ""
    });
  }

  const totalQty = items.reduce((sum, item) => sum + item.qty, 0);
  const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
  // 下单日期落在 2026 年 10-12 月，交期 10-30 天之后，避免整批订单都是过期状态
  const orderMonth = 10 + (index % 3);
  const orderDay = int(1, 20);
  const orderDate = new Date(2026, orderMonth - 1, orderDay);
  const deliveryDate = new Date(orderDate);
  deliveryDate.setDate(deliveryDate.getDate() + int(10, 30));
  const dateText = (date: Date) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const statusPool: SalesStatus[] = [
    "draft",
    "draft",
    "confirmed",
    "confirmed",
    "confirmed",
    "scheduled",
    "scheduled",
    "scheduled",
    "producing",
    "producing",
    "done",
    "done",
    "void",
    "confirmed"
  ];
  const status = statusPool[index % statusPool.length];

  return {
    id: index + 1,
    orderNo: `SO2026${pad(int(1, 12))}${pad(index + 1)}`,
    customer: customer.name,
    contact: customer.contact,
    customerPo: `${customer.prefix}-2026${pad(int(1, 90))}`,
    orderDate: dateText(orderDate),
    deliveryDate: dateText(deliveryDate),
    salesman,
    status,
    items,
    totalQty,
    totalAmount,
    remark:
      status === "void"
        ? "客户取消订单，原材料已退回"
        : status === "done"
          ? "已全部交货，客户签收"
          : "",
    createdAt: `${dateText(orderDate)} 09:${pad(int(0, 59))}`,
    doneQty: status === "done" ? totalQty : 0
  };
}

const store: SalesStore =
  scope[GLOBAL_KEY] ||
  (scope[GLOBAL_KEY] = {
    rows: Array.from({ length: 14 }, (_, i) => buildOrder(i)),
    seq: 14
  } as SalesStore);

export const salesOrders = store.rows;

function maxId() {
  return store.rows.reduce((max, row) => Math.max(max, row.id), 0);
}

function nextOrderNo() {
  const id = maxId() + 1;
  return `SO202612${pad(id)}`;
}

function amountOf(items: SalesItem[]) {
  const totalQty = items.reduce((sum, item) => sum + Number(item.qty || 0), 0);
  const totalAmount = items.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );
  return { totalQty, totalAmount };
}

/** 演示数据：已排产/生产中的订单挂到已有工单上，保证「订单 → 工单」能对上 */
function ensureLinks() {
  const workOrders = workOrderRows();
  if (!workOrders.length) return;
  const used = new Set<string>();
  salesOrders.forEach(order => {
    order.items.forEach(item => {
      if (item.workOrderNo) used.add(item.workOrderNo);
    });
  });
  salesOrders.forEach(order => {
    if (!["scheduled", "producing", "done"].includes(order.status)) return;
    order.items.forEach(item => {
      if (item.workOrderNo) return;
      const workOrder = workOrders.find(
        (row: any) =>
          row.productCode === item.productCode && !used.has(row.orderNo)
      );
      if (!workOrder) return;
      item.workOrderNo = workOrder.orderNo;
      used.add(workOrder.orderNo);
    });
  });
}

function computeDone(order: SalesOrder) {
  const workOrders = workOrderRows();
  let doneQty = 0;
  order.items.forEach(item => {
    if (!item.workOrderNo) return;
    const workOrder = workOrders.find(row => row.orderNo === item.workOrderNo);
    if (workOrder) doneQty += Number(workOrder.finishedQty || 0);
  });
  order.doneQty = Math.min(order.totalQty, doneQty);
  if (order.status === "scheduled" && order.doneQty > 0) {
    order.status = "producing";
  }
  if (order.doneQty >= order.totalQty && order.totalQty > 0) {
    order.status = "done";
  }
  return order;
}

function statusLabelOf(status: string) {
  return salesStatusLabel[status as SalesStatus] || status;
}

export default defineFakeRoute([
  {
    url: "/mes/sales/list",
    method: "get",
    response: ({ query }) => {
      ensureLinks();
      const keyword = String(query.keyword || "").trim();
      const status = String(query.status || "");
      const currentPage = Number(query.currentPage) || 1;
      const pageSize = Number(query.pageSize) || 10;

      let list = salesOrders.map(row => computeDone(row));
      if (keyword) {
        list = list.filter(row => {
          const hitHeader =
            row.orderNo.includes(keyword) ||
            row.customer.includes(keyword) ||
            row.customerPo.includes(keyword) ||
            row.salesman.includes(keyword);
          const hitItem = row.items.some(
            item =>
              item.productName.includes(keyword) ||
              item.productCode.includes(keyword) ||
              item.drawingNo.includes(keyword)
          );
          return hitHeader || hitItem;
        });
      }
      if (status) list = list.filter(row => row.status === status);

      const total = list.length;
      const start = (currentPage - 1) * pageSize;
      return {
        code: 0,
        message: "操作成功",
        data: {
          list: list.slice(start, start + pageSize).map(row => ({
            ...row,
            statusLabel: statusLabelOf(row.status),
            workOrderCount: row.items.filter(item => item.workOrderNo).length
          })),
          total,
          pageSize,
          currentPage
        }
      };
    }
  },
  {
    url: "/mes/sales/stats",
    method: "get",
    response: () => {
      ensureLinks();
      const list = salesOrders.map(row => computeDone(row));
      const pending = list.filter(row => row.status === "confirmed").length;
      const scheduled = list.filter(
        row => row.status === "scheduled" || row.status === "producing"
      ).length;
      const amount = list
        .filter(row => row.status !== "void")
        .reduce((sum, row) => sum + row.totalAmount, 0);
      const overdue = list.filter(
        row =>
          row.status !== "done" &&
          row.status !== "void" &&
          row.deliveryDate < nowText().slice(0, 10)
      ).length;
      return {
        code: 0,
        message: "操作成功",
        data: {
          total: list.length,
          pending,
          scheduled,
          amount,
          overdue
        }
      };
    }
  },
  {
    url: "/mes/sales/detail",
    method: "get",
    response: ({ query }) => {
      ensureLinks();
      const id = Number(query.id);
      const row = salesOrders.find(item => item.id === id);
      if (!row) {
        return {
          code: 4001,
          message: "销售订单不存在，刷新列表后再试",
          data: null
        };
      }
      const detail = computeDone(row);
      const workOrders = workOrderRows();
      const related = detail.items
        .filter(item => item.workOrderNo)
        .map(item => {
          const workOrder = workOrders.find(
            row => row.orderNo === item.workOrderNo
          );
          return {
            workOrderNo: item.workOrderNo,
            productName: item.productName,
            qty: item.qty,
            finishedQty: workOrder?.finishedQty ?? 0,
            status: workOrder?.status ?? "draft",
            machine: workOrder?.machine ?? ""
          };
        });
      return {
        code: 0,
        message: "操作成功",
        data: { ...detail, statusLabel: statusLabelOf(detail.status), related }
      };
    }
  },
  {
    url: "/mes/sales/save",
    method: "post",
    response: ({ body }) => {
      const payload = body || {};
      if (!payload.customer) {
        return { code: 4001, message: "客户不能为空", data: null };
      }
      if (!payload.deliveryDate) {
        return {
          code: 4001,
          message: "交期不能为空，排产要按交期倒排",
          data: null
        };
      }
      const items: SalesItem[] = (payload.items || []).map(item => ({
        productCode: item.productCode || "",
        productName: item.productName || "",
        spec: item.spec || "",
        drawingNo: item.drawingNo || "",
        material: item.material || "",
        qty: Number(item.qty) || 0,
        unit: item.unit || "件",
        price: Number(item.price) || 0,
        amount: (Number(item.qty) || 0) * (Number(item.price) || 0),
        deliveredQty: Number(item.deliveredQty) || 0,
        workOrderNo: item.workOrderNo || ""
      }));
      if (!items.length) {
        return { code: 4001, message: "订单至少要有一条明细", data: null };
      }
      const invalid = items.find(item => !item.productCode || item.qty <= 0);
      if (invalid) {
        return {
          code: 4001,
          message: "明细里产品编码和数量必须填写，数量要大于 0",
          data: null
        };
      }
      const totals = amountOf(items);

      if (payload.id) {
        const row = salesOrders.find(item => item.id === Number(payload.id));
        if (!row) {
          return { code: 4001, message: "销售订单不存在", data: null };
        }
        if (row.status !== "draft") {
          return {
            code: 4002,
            message: `当前状态是「${statusLabelOf(row.status)}」，只有草稿订单可以修改`,
            data: null
          };
        }
        Object.assign(row, {
          customer: payload.customer,
          contact: payload.contact || "",
          customerPo: payload.customerPo || "",
          orderDate: payload.orderDate || row.orderDate,
          deliveryDate: payload.deliveryDate,
          salesman: payload.salesman || "",
          remark: payload.remark || "",
          items,
          totalQty: totals.totalQty,
          totalAmount: totals.totalAmount
        });
        return { code: 0, message: "订单已保存", data: row };
      }

      const created: SalesOrder = {
        id: maxId() + 1,
        orderNo: nextOrderNo(),
        customer: payload.customer,
        contact: payload.contact || "",
        customerPo: payload.customerPo || "",
        orderDate: payload.orderDate || nowText().slice(0, 10),
        deliveryDate: payload.deliveryDate,
        salesman: payload.salesman || "",
        status: "draft",
        items,
        totalQty: totals.totalQty,
        totalAmount: totals.totalAmount,
        remark: payload.remark || "",
        createdAt: nowText(),
        doneQty: 0
      };
      salesOrders.unshift(created);
      return { code: 0, message: "订单已创建", data: created };
    }
  },
  {
    url: "/mes/sales/confirm",
    method: "post",
    response: ({ body }) => {
      const id = Number(body?.id);
      const row = salesOrders.find(item => item.id === id);
      if (!row) {
        return { code: 4001, message: "销售订单不存在", data: null };
      }
      if (row.status !== "draft") {
        return {
          code: 4002,
          message: `当前状态是「${statusLabelOf(row.status)}」，只有草稿订单需要确认`,
          data: null
        };
      }
      row.status = "confirmed";
      return {
        code: 0,
        message: "订单已确认，可以转生产工单了",
        data: { id: row.id, status: row.status }
      };
    }
  },
  {
    url: "/mes/sales/to-workorder",
    method: "post",
    response: ({ body }) => {
      const id = Number(body?.id);
      const index = Number(body?.itemIndex ?? -1);
      const row = salesOrders.find(item => item.id === id);
      if (!row) {
        return { code: 4001, message: "销售订单不存在", data: null };
      }
      if (row.status === "draft") {
        return {
          code: 4002,
          message: "草稿订单还没确认，先点「确认」再转工单",
          data: null
        };
      }
      if (row.status === "void" || row.status === "done") {
        return {
          code: 4002,
          message: `订单${statusLabelOf(row.status)}了，不能再转工单`,
          data: null
        };
      }
      const item = row.items[index];
      if (!item) {
        return { code: 4001, message: "没找到这条订单明细", data: null };
      }
      if (item.workOrderNo) {
        return {
          code: 4003,
          message: `这条明细已经转过工单 ${item.workOrderNo}，不用重复转`,
          data: null
        };
      }

      const workOrders = workOrderRows();
      const seq = workOrders.length + 1;
      const workOrderNo = `WO2026${pad(new Date().getMonth() + 1)}${pad(seq)}`;
      const routes = [
        {
          seq: 1,
          name: "CNC 车削",
          machineType: "数控车",
          machine: "TURN-01",
          programNo: `TURN-${item.productCode}`,
          programVersion: "V1.0",
          hours: Number((item.qty * 0.02).toFixed(1)),
          outsourced: false
        },
        {
          seq: 2,
          name: "CNC 精铣",
          machineType: "加工中心",
          machine: "CNC-02",
          programNo: `MILL-${item.productCode}`,
          programVersion: "V1.0",
          hours: Number((item.qty * 0.03).toFixed(1)),
          outsourced: false
        },
        {
          seq: 3,
          name: "去毛刺",
          machineType: "手工",
          machine: "手工",
          programNo: "",
          programVersion: "",
          hours: Number((item.qty * 0.01).toFixed(1)),
          outsourced: false
        }
      ];

      workOrders.unshift({
        id: workOrders.length + 1,
        orderNo: workOrderNo,
        customerOrderNo: row.orderNo,
        customer: row.customer,
        productCode: item.productCode,
        productName: item.productName,
        drawingNo: item.drawingNo,
        qty: item.qty,
        finishedQty: 0,
        defectQty: 0,
        status: "issued",
        priority: "normal",
        planStart: nowText().slice(0, 10),
        planEnd: row.deliveryDate,
        actualStart: "",
        actualEnd: "",
        machine: "TURN-01",
        owner: row.salesman || "陈计划",
        remark: `由销售订单 ${row.orderNo} 转入`,
        routes,
        reports: []
      } as any);

      item.workOrderNo = workOrderNo;
      row.status = "scheduled";

      return {
        code: 0,
        message: `已生成生产工单 ${workOrderNo}，去「生产工单」页就能看到并派工`,
        data: { workOrderNo, id: row.id, status: row.status }
      };
    }
  },
  {
    url: "/mes/sales/void",
    method: "post",
    response: ({ body }) => {
      const id = Number(body?.id);
      const row = salesOrders.find(item => item.id === id);
      if (!row) {
        return { code: 4001, message: "销售订单不存在", data: null };
      }
      if (row.status === "void") {
        return { code: 4002, message: "订单已经作废了", data: null };
      }
      if (row.items.some(item => item.workOrderNo)) {
        return {
          code: 4003,
          message:
            "订单已经转过生产工单，不能直接作废；请先处理对应的生产工单，避免工单挂在已作废的订单上",
          data: null
        };
      }
      row.status = "void";
      return {
        code: 0,
        message: "订单已作废",
        data: { id: row.id, status: row.status }
      };
    }
  },
  {
    url: "/mes/sales/delete",
    method: "post",
    response: ({ body }) => {
      const id = Number(body?.id);
      const index = salesOrders.findIndex(item => item.id === id);
      if (index < 0) {
        return { code: 4001, message: "销售订单不存在", data: null };
      }
      const row = salesOrders[index];
      if (row.status !== "draft") {
        return {
          code: 4002,
          message: `只有草稿订单可以删除，当前状态是「${statusLabelOf(row.status)}」`,
          data: null
        };
      }
      salesOrders.splice(index, 1);
      return { code: 0, message: "订单已删除", data: null };
    }
  }
]);
