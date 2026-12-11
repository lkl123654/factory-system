/**
 * 考勤接口（mock）
 *
 * 三种接法都在这里给了：
 *   1. 中控 ZKTeco 主动推（ADMS）：设备访问 /iclock/cdata 握手 + 推 ATTLOG
 *   2. 通用 HTTP 上报：任何设备/中间件 POST /attendance/punch
 *   3. 只能导出文件的老设备：走 /attendance/record/import（CSV 文本）
 *
 * 真实后端把这几个入口换成落库 + 队列即可，字段名不用动，前端页面不用改。
 */
import { defineFakeRoute } from "vite-plugin-fake-server/client";
import {
  attendanceStats,
  dateKey,
  devices,
  employees,
  findEmployee,
  fixRecord,
  fmt,
  ingest,
  liveSummary,
  queryRecords,
  syncDevice
} from "../mock-shared/attendance-store";

function toText(value: unknown) {
  if (value === undefined || value === null) return "";
  return Array.isArray(value) ? String(value[0] ?? "") : String(value);
}

export default defineFakeRoute([
  {
    url: "/attendance/live",
    method: "get",
    response: () => ({ code: 0, message: "操作成功", data: liveSummary() })
  },
  {
    url: "/attendance/stats",
    method: "get",
    response: () => ({ code: 0, message: "操作成功", data: attendanceStats() })
  },
  {
    url: "/attendance/record/list",
    method: "get",
    response: ({ query }) => ({
      code: 0,
      message: "操作成功",
      data: queryRecords({
        date: toText(query.date),
        dept: toText(query.dept),
        keyword: toText(query.keyword),
        status: toText(query.status),
        currentPage: Number(query.currentPage || 1),
        pageSize: Number(query.pageSize || 10)
      })
    })
  },
  {
    url: "/attendance/record/fix",
    method: "post",
    response: ({ body }) => {
      const res = fixRecord({
        empCode: String(body?.empCode || ""),
        date: String(body?.date || dateKey(new Date())),
        time: String(body?.time || ""),
        type: body?.type === "out" ? "out" : "in",
        remark: body?.remark
      });
      return { code: res.ok ? 0 : 4001, message: res.message, data: null };
    }
  },
  {
    url: "/attendance/employee/list",
    method: "get",
    response: ({ query }) => {
      const keyword = String(query.keyword || "").trim();
      const dept = String(query.dept || "").trim();
      let list = employees.slice();
      if (keyword) {
        list = list.filter(
          e =>
            e.empCode.includes(keyword) ||
            e.name.includes(keyword) ||
            e.cardNo.includes(keyword)
        );
      }
      if (dept) list = list.filter(e => e.dept === dept);
      const currentPage = Number(query.currentPage || 1);
      const pageSize = Number(query.pageSize || 10);
      const start = (currentPage - 1) * pageSize;
      return {
        code: 0,
        message: "操作成功",
        data: {
          list: list.slice(start, start + pageSize),
          total: list.length,
          pageSize,
          currentPage,
          depts: Array.from(new Set(employees.map(e => e.dept)))
        }
      };
    }
  },
  {
    url: "/attendance/employee/save",
    method: "post",
    response: ({ body }) => {
      const empCode = String(body?.empCode || "").trim();
      const name = String(body?.name || "").trim();
      if (!empCode || !name) {
        return { code: 4001, message: "工号和姓名必填", data: null };
      }
      const exists = employees.find(e => e.empCode === empCode);
      if (exists && exists.id !== Number(body?.id || 0)) {
        return { code: 4002, message: `工号 ${empCode} 已存在`, data: null };
      }
      if (exists) {
        Object.assign(exists, {
          name,
          dept: body.dept || exists.dept,
          post: body.post || exists.post,
          shiftKey: body.shiftKey || exists.shiftKey,
          cardNo: body.cardNo || exists.cardNo
        });
        return { code: 0, message: "已保存", data: exists };
      }
      const created = {
        id: employees.reduce((m, e) => Math.max(m, e.id), 0) + 1,
        empCode,
        name,
        dept: body.dept || "机加工一车间",
        post: body.post || "操作工",
        shiftKey: body.shiftKey || "day",
        cardNo: body.cardNo || String(9000000 + employees.length * 131),
        status: "active" as const,
        joinDate: dateKey(new Date())
      };
      employees.push(created);
      return { code: 0, message: "已新增员工", data: created };
    }
  },
  {
    url: "/attendance/employee/toggle",
    method: "post",
    response: ({ body }) => {
      const emp = findEmployee(String(body?.empCode || ""));
      if (!emp) return { code: 4001, message: "员工不存在", data: null };
      emp.status = emp.status === "active" ? "left" : "active";
      return {
        code: 0,
        message: emp.status === "active" ? "已恢复在职" : "已标记离职",
        data: emp
      };
    }
  },
  {
    url: "/attendance/device/list",
    method: "get",
    response: () => ({
      code: 0,
      message: "操作成功",
      data: { list: devices, total: devices.length }
    })
  },
  {
    url: "/attendance/device/save",
    method: "post",
    response: ({ body }) => {
      const sn = String(body?.sn || "").trim();
      if (!sn) return { code: 4001, message: "设备序列号必填", data: null };
      const exists = devices.find(d => d.sn === sn);
      if (exists && exists.id !== Number(body?.id || 0)) {
        return { code: 4002, message: `序列号 ${sn} 已存在`, data: null };
      }
      if (exists) {
        Object.assign(exists, {
          name: body.name || exists.name,
          location: body.location || exists.location,
          model: body.model || exists.model,
          ip: body.ip || exists.ip,
          protocol: body.protocol || exists.protocol,
          status: body.status || exists.status
        });
        return { code: 0, message: "已保存", data: exists };
      }
      const created = {
        id: devices.reduce((m, d) => Math.max(m, d.id), 0) + 1,
        sn,
        name: body.name || sn,
        location: body.location || "未填写",
        model: body.model || "未知型号",
        ip: body.ip || "",
        protocol: body.protocol || "adms",
        online: false,
        lastHeartbeat: "",
        todayCount: 0,
        status: "normal" as const
      };
      devices.push(created);
      return {
        code: 0,
        message: "已新增设备，等待设备首次心跳",
        data: created
      };
    }
  },
  {
    url: "/attendance/device/delete",
    method: "post",
    response: ({ body }) => {
      const id = Number(body?.id || 0);
      const index = devices.findIndex(d => d.id === id);
      if (index < 0) return { code: 4001, message: "设备不存在", data: null };
      devices.splice(index, 1);
      return { code: 0, message: "已删除", data: null };
    }
  },
  {
    url: "/attendance/device/sync",
    method: "post",
    response: ({ body }) => {
      const res = syncDevice(Number(body?.id || 0));
      return {
        code: res.ok ? 0 : 4003,
        message: res.message,
        data: { count: res.count }
      };
    }
  },
  {
    // 通用 HTTP 上报：设备或中间件直接把打卡记录 POST 上来
    url: "/attendance/punch",
    method: "post",
    response: ({ body }) => {
      const deviceSn = String(body?.deviceSn || "");
      const records = Array.isArray(body?.records) ? body.records : [];
      if (!deviceSn) {
        return { code: 4001, message: "缺少 deviceSn", data: null };
      }
      if (!records.length) {
        return { code: 4001, message: "records 不能为空", data: null };
      }
      const count = ingest({ deviceSn, records });
      return {
        code: 0,
        message: `已接收 ${count} 条打卡记录`,
        data: { count }
      };
    }
  },
  {
    // 老设备：只能导出 CSV，前端/中间件把文本贴进来
    url: "/attendance/record/import",
    method: "post",
    response: ({ body }) => {
      const deviceSn = String(body?.deviceSn || "");
      const csv = String(body?.csv || "").trim();
      if (!deviceSn || !csv) {
        return {
          code: 4001,
          message: "设备序列号与 CSV 内容都必填",
          data: null
        };
      }
      const records = csv
        .split(/\r?\n/)
        .map(line => line.split(",").map(cell => cell.trim()))
        .filter(cells => cells.length >= 2 && cells[0])
        .map(cells => ({
          empCode: cells[0],
          punchTime: cells[1],
          type: cells[2] === "out" ? ("out" as const) : ("in" as const),
          mode: "导入"
        }));
      const count = ingest({ deviceSn, records });
      return {
        code: 0,
        message: `已导入 ${count} 条记录`,
        data: { count, parsed: records.length }
      };
    }
  },
  {
    // 页面上的「接入指引」也从后端拿，避免文档和接口对不上
    url: "/attendance/integration",
    method: "get",
    response: () => ({
      code: 0,
      message: "操作成功",
      data: {
        updatedAt: fmt(new Date()),
        serverTime: fmt(new Date()),
        methods: [
          {
            key: "adms",
            name: "中控 ZKTeco 主动上报（ADMS）",
            hint: "设备菜单里填「服务器地址 + 端口」，设备会自己来握手再推 ATTLOG",
            steps: [
              "设备端：通讯设置 → 云服务/ADMS 服务器地址填 http://你的服务器IP:8080，端口 8080",
              "设备端：把设备的序列号记下来，在「考勤设备」里新增这台设备（SN 必须一致）",
              "服务端确认能收到 GET /iclock/cdata?SN=xxx&options=all（握手）",
              "确认能收到 POST /iclock/cdata?SN=xxx&table=ATTLOG（打卡明文，字段用 \\t 分隔）"
            ],
            sample:
              "POST /iclock/cdata?SN=CKZB-2024-0148&table=ATTLOG\nContent-Type: text/plain\n\nE1001\t2026-12-11 08:01:12\t0\t1\t0\t0"
          },
          {
            key: "http",
            name: "通用 HTTP 上报（任意品牌/中间件）",
            hint: "设备厂商的 SDK、网关或你自己的采集程序，把记录 POST 到 /attendance/punch",
            steps: [
              "按 { deviceSn, records:[{ empCode, punchTime, type?, mode? }] } 组装 JSON",
              "punchTime 用 YYYY-MM-DD HH:mm，服务端按班次规则算迟到/早退",
              "接口幂等：同一个人同一分钟重复推送只落一条"
            ],
            sample:
              'POST /attendance/punch\\n{ "deviceSn": "CKZB-2024-0148", "records": [ { "empCode": "E1001", "punchTime": "2026-12-11 08:01", "type": "in" } ] }'
          },
          {
            key: "file",
            name: "CSV 导入（只能导出的老设备）",
            hint: "每行一个记录，格式 工号,时间,类型，导入后和实时记录走同一套规则",
            steps: [
              "从设备软件导出考勤明细，整理成三列：工号,时间,in|out",
              "在「考勤设备」里点「CSV 导入」，选择设备、粘贴内容",
              "导入的记录 source 标记为「导入」，出问题可以按设备号回溯"
            ],
            sample: "E1001,2026-12-11 08:01,in\nE1001,2026-12-11 17:02,out"
          }
        ],
        fields: [
          { field: "deviceSn", desc: "设备序列号，必须先在设备管理里登记" },
          { field: "empCode", desc: "员工工号，对应花名册（不是系统账号）" },
          { field: "punchTime", desc: "打卡时间 YYYY-MM-DD HH:mm" },
          { field: "type", desc: "in 上班 / out 下班，不传则按班次推断" },
          { field: "mode", desc: "卡/指纹/人脸/补卡，仅用于追溯" }
        ]
      }
    })
  },
  /* ---------------- 中控 ZKTeco ADMS 兼容入口 ---------------- */
  {
    url: "/iclock/cdata",
    method: "get",
    response: ({ query }) => {
      const sn = String(query.SN || "");
      const options = String(query.options || "");
      const device = devices.find(d => d.sn === sn);
      if (!device) {
        // 中控设备只认纯文本，返回 OK 才会继续推
        return "OK";
      }
      device.online = true;
      device.lastHeartbeat = fmt(new Date());
      if (options) {
        // 握手响应：告诉设备多久来取一次指令、时间戳格式
        return `GET OPTION FROM: ${sn}\nStamp=9999\nOpStamp=9999\nErrorDelay=30\nRequestDelay=5\nTransTimes=00:00;14:05\nTransInterval=1\nTransFlag=TransData AttLog\nTimeZone=8\nRealtime=1\nEncrypt=0`;
      }
      return "OK";
    }
  },
  {
    url: "/iclock/cdata",
    method: "post",
    response: ({ query, body }) => {
      const sn = String(query.SN || "");
      const table = String(query.table || "");
      const device = devices.find(d => d.sn === sn);
      if (device) {
        device.online = true;
        device.lastHeartbeat = fmt(new Date());
      }
      if (table !== "ATTLOG") return "OK";
      const text = typeof body === "string" ? body : String(body || "");
      const records = text
        .split(/\r?\n/)
        .map(line => line.split("\t"))
        .filter(cells => cells.length >= 2 && cells[0])
        .map(cells => ({
          empCode: cells[0],
          // 设备给的是 2026-12-11 08:01:12，截到分钟
          punchTime: String(cells[1] || "").slice(0, 16),
          mode: "人脸"
        }));
      const count = ingest({ deviceSn: sn, records });
      // 中控要求响应体以 OK: 开头，否则会重推
      return `OK: ${count}`;
    }
  },
  {
    url: "/iclock/getrequest",
    method: "get",
    response: () => "OK"
  }
]);
