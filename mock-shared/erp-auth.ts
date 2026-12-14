/**
 * 共享的账号 / 角色 / 权限内存库（mock 专用，不进生产包）
 *
 * 和 erp-store 一样挂到 globalThis：vite-plugin-fake-server 会用 esbuild 把每个
 * mock 文件各打一份，只有挂到全局对象上，登录接口和用户管理接口才看得见同一份数据。
 *
 * 权限码规则：`域:模块:动作`，例如
 *   mes:workorder:create  工单新建
 *   wms:outbound:audit    出库审核
 *   qms:inspection:judge  检验判定
 * 超级权限用 `*:*:*` 表示全部。
 */

export interface RoleDef {
  id: number;
  key: string;
  name: string;
  description: string;
  permissions: string[];
  builtin: boolean;
  createdAt: string;
}

export interface UserDef {
  id: number;
  username: string;
  password: string;
  nickname: string;
  phone: string;
  dept: string;
  roles: string[];
  enabled: boolean;
  /**
   * 一线员工标记：这类账号只存在于考勤机与花名册里，不开放系统登录。
   * 真实系统里由 HR 系统同步，禁止出现在账号管理里被误开权限。
   */
  employee?: boolean;
  createdAt: string;
}

/** 所有可选权限码，角色编辑页按这个分组勾选 */
export const permissionCatalog = [
  {
    group: "订单与计划",
    items: [
      { code: "mes:workorder:view", label: "工单查看" },
      { code: "mes:workorder:create", label: "工单新建" },
      { code: "mes:workorder:edit", label: "工单编辑" },
      { code: "mes:workorder:delete", label: "工单删除" },
      { code: "mes:sales:view", label: "销售订单查看" },
      { code: "mes:sales:create", label: "销售订单新建" },
      { code: "mes:sales:edit", label: "销售订单编辑" },
      { code: "mes:sales:confirm", label: "销售订单确认" },
      { code: "mes:sales:to-workorder", label: "销售订单转工单" },
      { code: "mes:sales:void", label: "销售订单作废" },
      { code: "mes:sales:delete", label: "销售订单删除" },
      { code: "mes:schedule:view", label: "生产排程查看" },
      { code: "mes:schedule:create", label: "生产排程新建" },
      { code: "mes:schedule:edit", label: "生产排程调整" },
      { code: "mes:schedule:delete", label: "生产排程取消" }
    ]
  },
  {
    group: "生产执行",
    items: [
      { code: "mes:report:view", label: "报工记录查看" },
      { code: "mes:report:create", label: "报工登记" },
      { code: "mes:report:delete", label: "报工记录删除" },
      { code: "mes:board:view", label: "工单看板" },
      { code: "mes:shift:view", label: "交接班查看" },
      { code: "mes:shift:create", label: "交接班建单/编辑" },
      { code: "mes:shift:submit", label: "交接班提交/签收" },
      { code: "mes:shift:delete", label: "交接班删除" },
      { code: "mes:picking:view", label: "领料单查看" },
      { code: "mes:picking:create", label: "领料单建单/编辑" },
      { code: "mes:picking:submit", label: "领料单提交" },
      { code: "mes:picking:issue", label: "领料发料（扣库存）" },
      { code: "mes:picking:delete", label: "领料单删除" }
    ]
  },
  {
    group: "仓储管理",
    items: [
      { code: "wms:inbound:view", label: "入库单查看" },
      { code: "wms:inbound:create", label: "入库单新建" },
      { code: "wms:inbound:edit", label: "入库单编辑" },
      { code: "wms:inbound:submit", label: "入库提交待检" },
      { code: "wms:inbound:audit", label: "入库审核" },
      { code: "wms:inbound:delete", label: "入库单删除" },
      { code: "wms:outbound:view", label: "出库单查看" },
      { code: "wms:outbound:create", label: "出库单新建" },
      { code: "wms:outbound:edit", label: "出库单编辑" },
      { code: "wms:outbound:submit", label: "出库提交" },
      { code: "wms:outbound:audit", label: "出库审核" },
      { code: "wms:outbound:delete", label: "出库单删除" },
      { code: "wms:stock:view", label: "库存台账查看" },
      { code: "wms:stocktake:view", label: "库存盘点查看" },
      { code: "wms:stocktake:create", label: "生成盘点单" },
      { code: "wms:stocktake:submit", label: "提交盘点" },
      { code: "wms:stocktake:audit", label: "审核调账" },
      { code: "wms:stocktake:delete", label: "盘点单删除" }
    ]
  },
  {
    group: "质量管理",
    items: [
      { code: "qms:inspection:view", label: "检验单查看" },
      { code: "qms:inspection:create", label: "检验单新建" },
      { code: "qms:inspection:judge", label: "检验判定" },
      { code: "qms:inspection:delete", label: "检验单删除" },
      { code: "qms:defect:view", label: "不良品查看" },
      { code: "qms:defect:create", label: "开不良单" },
      { code: "qms:defect:edit", label: "不良单编辑" },
      { code: "qms:defect:dispose", label: "不良品处理" },
      { code: "qms:defect:close", label: "关闭不良单" },
      { code: "qms:defect:delete", label: "不良单删除" },
      { code: "qms:trace:view", label: "质量追溯" }
    ]
  },
  {
    group: "报表中心",
    items: [
      { code: "report:production:view", label: "生产报表查看" },
      { code: "report:production:export", label: "生产报表导出" }
    ]
  },
  {
    group: "考勤管理",
    items: [
      { code: "att:live:view", label: "实时在岗查看" },
      { code: "att:record:view", label: "打卡记录查看" },
      { code: "att:record:fix", label: "补卡/异常处理" },
      { code: "att:device:view", label: "考勤设备查看" },
      { code: "att:device:manage", label: "考勤设备维护" },
      { code: "att:employee:view", label: "员工名册查看" },
      { code: "att:employee:manage", label: "员工名册维护" },
      { code: "att:shift:manage", label: "班次规则维护" }
    ]
  },
  {
    group: "系统管理",
    items: [
      { code: "sys:user:view", label: "用户查看" },
      { code: "sys:user:create", label: "用户新建" },
      { code: "sys:user:edit", label: "用户编辑" },
      { code: "sys:user:delete", label: "用户删除" },
      { code: "sys:role:view", label: "角色查看" },
      { code: "sys:role:create", label: "角色新建" },
      { code: "sys:role:edit", label: "角色编辑" },
      { code: "sys:role:delete", label: "角色删除" }
    ]
  }
];

const allCodes = permissionCatalog.flatMap(group =>
  group.items.map(i => i.code)
);

const initialRoles: RoleDef[] = [
  {
    id: 1,
    key: "admin",
    name: "系统管理员",
    description: "全部菜单与按钮权限，负责账号、角色与基础设置",
    permissions: ["*:*:*"],
    builtin: true,
    createdAt: "2026-11-20 09:00"
  },
  {
    id: 2,
    key: "planner",
    name: "计划员",
    description: "接单、建工单、排工艺路线与生产排程，不碰仓库与质检",
    permissions: [
      "mes:workorder:view",
      "mes:workorder:create",
      "mes:workorder:edit",
      "mes:workorder:delete",
      "mes:sales:view",
      "mes:sales:create",
      "mes:sales:edit",
      "mes:sales:confirm",
      "mes:sales:to-workorder",
      "mes:sales:void",
      "mes:sales:delete",
      "mes:schedule:view",
      "mes:schedule:create",
      "mes:schedule:edit",
      "mes:schedule:delete",
      "mes:board:view",
      "report:production:view",
      "report:production:export"
    ],
    builtin: false,
    createdAt: "2026-11-20 09:10"
  },
  {
    id: 3,
    key: "leader",
    name: "班组长",
    description:
      "现场管理岗：代报工、领料、交接班、看板与考勤查看，能补卡；一线操作工不开放账号",
    permissions: [
      "mes:workorder:view",
      "mes:report:view",
      "mes:report:create",
      "mes:report:delete",
      "mes:board:view",
      "mes:shift:view",
      "mes:shift:create",
      "mes:shift:submit",
      "mes:shift:delete",
      "mes:picking:view",
      "mes:picking:create",
      "mes:picking:submit",
      "mes:picking:delete",
      "att:live:view",
      "att:record:view",
      "att:record:fix",
      "att:employee:view",
      "report:production:view"
    ],
    builtin: false,
    createdAt: "2026-11-20 09:20"
  },
  {
    id: 4,
    key: "warehouse",
    name: "仓管员",
    description:
      "入库、出库、库存台账与盘点，负责给车间领料单发料；不含质检判定",
    permissions: [
      "mes:picking:view",
      "mes:picking:issue",
      "wms:inbound:view",
      "wms:inbound:create",
      "wms:inbound:edit",
      "wms:inbound:submit",
      "wms:inbound:delete",
      "wms:outbound:view",
      "wms:outbound:create",
      "wms:outbound:edit",
      "wms:outbound:submit",
      "wms:outbound:delete",
      "wms:stock:view",
      "wms:stocktake:view",
      "wms:stocktake:create",
      "wms:stocktake:submit",
      "wms:stocktake:delete"
    ],
    builtin: false,
    createdAt: "2026-11-20 09:30"
  },
  {
    id: 5,
    key: "quality",
    name: "质检员",
    description: "检验单判定与入库审核，能看库存但不能改账",
    permissions: [
      "qms:inspection:view",
      "qms:inspection:create",
      "qms:inspection:judge",
      "qms:inspection:delete",
      "qms:defect:view",
      "qms:defect:create",
      "qms:defect:edit",
      "qms:defect:dispose",
      "qms:defect:close",
      "qms:defect:delete",
      "qms:trace:view",
      "wms:inbound:view",
      "wms:inbound:audit",
      "wms:stock:view",
      "report:production:view"
    ],
    builtin: false,
    createdAt: "2026-11-20 09:40"
  },
  {
    id: 6,
    key: "manager",
    name: "车间主管",
    description:
      "车间二级管理：工单、报工、看板、领料、考勤全看，仓储与质量只读",
    permissions: [
      "mes:workorder:view",
      "mes:workorder:edit",
      "mes:report:view",
      "mes:report:create",
      "mes:report:delete",
      "mes:board:view",
      "mes:shift:view",
      "mes:shift:create",
      "mes:shift:submit",
      "mes:shift:delete",
      "mes:picking:view",
      "mes:picking:create",
      "mes:picking:submit",
      "mes:picking:issue",
      "mes:picking:delete",
      "mes:sales:view",
      "mes:sales:confirm",
      "mes:schedule:view",
      "mes:schedule:create",
      "mes:schedule:edit",
      "mes:schedule:delete",
      "wms:inbound:view",
      "wms:outbound:view",
      "wms:stock:view",
      "wms:stocktake:view",
      "qms:inspection:view",
      "qms:defect:view",
      "qms:trace:view",
      "att:live:view",
      "att:record:view",
      "att:record:fix",
      "att:device:view",
      "att:employee:view",
      "report:production:view",
      "report:production:export"
    ],
    builtin: false,
    createdAt: "2026-11-20 09:50"
  },
  {
    id: 7,
    key: "director",
    name: "厂长",
    description:
      "全厂视角：各模块只读 + 关键单据审批（入库、出库、盘点），改动类操作仍交给岗位负责人",
    permissions: [
      "mes:workorder:view",
      "mes:workorder:edit",
      "mes:report:view",
      "mes:board:view",
      "mes:shift:view",
      "mes:picking:view",
      "mes:picking:issue",
      "mes:sales:view",
      "mes:sales:confirm",
      "mes:schedule:view",
      "wms:inbound:view",
      "wms:inbound:audit",
      "wms:outbound:view",
      "wms:outbound:audit",
      "wms:stock:view",
      "wms:stocktake:view",
      "wms:stocktake:audit",
      "qms:inspection:view",
      "qms:inspection:judge",
      "qms:defect:view",
      "qms:trace:view",
      "att:live:view",
      "att:record:view",
      "att:device:view",
      "att:employee:view",
      "report:production:view",
      "report:production:export"
    ],
    builtin: false,
    createdAt: "2026-11-20 10:00"
  },
  {
    id: 8,
    key: "hr",
    name: "人事行政",
    description:
      "考勤与人员：设备维护、班次规则、员工名册、补卡审批，不参与生产与仓储操作",
    permissions: [
      "att:live:view",
      "att:record:view",
      "att:record:fix",
      "att:device:view",
      "att:device:manage",
      "att:employee:view",
      "att:employee:manage",
      "att:shift:manage",
      "sys:user:view",
      "mes:board:view"
    ],
    builtin: false,
    createdAt: "2026-11-20 10:10"
  }
];

const initialUsers: UserDef[] = [
  {
    id: 1,
    username: "admin",
    password: "admin123",
    nickname: "系统管理员",
    phone: "13800000001",
    dept: "信息部",
    roles: ["admin"],
    enabled: true,
    createdAt: "2026-11-20 09:00"
  },
  {
    id: 2,
    username: "planner01",
    password: "planner123",
    nickname: "陈计划",
    phone: "13800000002",
    dept: "生产计划部",
    roles: ["planner"],
    enabled: true,
    createdAt: "2026-11-21 10:00"
  },
  {
    id: 3,
    username: "leader01",
    password: "leader123",
    nickname: "王组长",
    phone: "13800000003",
    dept: "机加工一车间",
    roles: ["leader"],
    enabled: true,
    createdAt: "2026-11-21 10:10"
  },
  {
    id: 4,
    username: "store01",
    password: "store123",
    nickname: "王仓库",
    phone: "13800000004",
    dept: "仓储部",
    roles: ["warehouse"],
    enabled: true,
    createdAt: "2026-11-21 10:20"
  },
  {
    id: 5,
    username: "qc01",
    password: "qc123456",
    nickname: "李质检",
    phone: "13800000005",
    dept: "品质部",
    roles: ["quality"],
    enabled: true,
    createdAt: "2026-11-21 10:30"
  },
  {
    id: 6,
    username: "manager01",
    password: "manager123",
    nickname: "赵主管",
    phone: "13800000006",
    dept: "生产部",
    roles: ["manager"],
    enabled: true,
    createdAt: "2026-11-21 10:40"
  },
  {
    id: 7,
    username: "director01",
    password: "director123",
    nickname: "孙厂长",
    phone: "13800000007",
    dept: "厂部",
    roles: ["director"],
    enabled: true,
    createdAt: "2026-11-21 10:50"
  },
  {
    id: 8,
    username: "hr01",
    password: "hr123456",
    nickname: "周人事",
    phone: "13800000008",
    dept: "人事行政部",
    roles: ["hr"],
    enabled: true,
    createdAt: "2026-11-21 11:00"
  },
  {
    // 一线员工：只存在于花名册与考勤机里，登录时会被明确拒绝
    id: 9,
    username: "worker01",
    password: "worker123",
    nickname: "李四",
    phone: "13800000009",
    dept: "机加工一车间",
    roles: [],
    enabled: true,
    employee: true,
    createdAt: "2026-11-21 11:10"
  }
];

const GLOBAL_KEY = "__CNC_ERP_AUTH__";

interface AuthShape {
  roles: RoleDef[];
  users: UserDef[];
}

const globalScope = globalThis as any;
const auth: AuthShape =
  globalScope[GLOBAL_KEY] ||
  (globalScope[GLOBAL_KEY] = { roles: initialRoles, users: initialUsers });

export const roles = auth.roles;

export const users = auth.users;

export function findUser(username: string) {
  return users.find(u => u.username === username);
}

export function roleByKey(key: string) {
  return roles.find(r => r.key === key);
}

/** 把角色 key 汇总成权限码（去重；遇到 *:*:* 直接返回超权） */
export function permissionsOf(roleKeys: string[]) {
  const result = new Set<string>();
  roleKeys.forEach(key => {
    const role = roleByKey(key);
    role?.permissions.forEach(code => result.add(code));
  });
  if (result.has("*:*:*")) return ["*:*:*"];
  // 只保留当前目录里存在的码，避免历史脏数据把界面搞乱
  return Array.from(result).filter(code => allCodes.includes(code));
}

export function nextUserId() {
  return users.reduce((max, u) => Math.max(max, u.id), 0) + 1;
}

export function nextRoleId() {
  return roles.reduce((max, r) => Math.max(max, r.id), 0) + 1;
}
