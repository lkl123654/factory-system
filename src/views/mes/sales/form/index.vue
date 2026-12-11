<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { message } from "@/utils/message";
import { saveSalesOrder } from "../utils/api";
import type { SalesForm, SalesItem, SalesOrder } from "../utils/types";

defineOptions({ name: "SalesFormDialog" });

const props = defineProps<{ visible: boolean; row: SalesOrder | null }>();
const emit = defineEmits<{
  "update:visible": [boolean];
  submitted: [];
}>();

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

const customers = [
  "无锡威孚高科",
  "常州光洋轴承",
  "宁德时代结构件",
  "深圳汇川技术",
  "苏州恒力精密",
  "宁波华翔机械",
  "昆山精密五金",
  "上海瑞玛工业"
];

const salesmen = ["陈计划", "李业务", "周业务"];

const dialogVisible = computed({
  get: () => props.visible,
  set: val => emit("update:visible", val)
});

const formRef = ref<FormInstance>();
const submitting = ref(false);

function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function emptyItem(): SalesItem {
  return {
    productCode: "",
    productName: "",
    spec: "",
    drawingNo: "",
    material: "",
    qty: 100,
    unit: "件",
    price: 0,
    amount: 0,
    deliveredQty: 0,
    workOrderNo: ""
  };
}

function defaultForm(): SalesForm {
  return {
    customer: "",
    contact: "",
    customerPo: "",
    orderDate: today(),
    deliveryDate: "",
    salesman: "陈计划",
    remark: "",
    items: [emptyItem()]
  };
}

const form = reactive<SalesForm>(defaultForm());

const totalQty = computed(() =>
  form.items.reduce((sum, item) => sum + Number(item.qty || 0), 0)
);
const totalAmount = computed(() =>
  form.items.reduce(
    (sum, item) => sum + Number(item.qty || 0) * Number(item.price || 0),
    0
  )
);

const rules = computed<FormRules>(() => ({
  customer: [{ required: true, message: "客户必填", trigger: "blur" }],
  deliveryDate: [
    { required: true, message: "交期必填，排产要按交期倒排", trigger: "change" }
  ]
}));

function initForm() {
  const row = props.row;
  if (row) {
    form.id = row.id;
    form.customer = row.customer;
    form.contact = row.contact;
    form.customerPo = row.customerPo;
    form.orderDate = row.orderDate;
    form.deliveryDate = row.deliveryDate;
    form.salesman = row.salesman;
    form.remark = row.remark;
    form.items = (row.items || []).map(item => ({ ...item }));
    if (!form.items.length) form.items = [emptyItem()];
  } else {
    Object.assign(form, defaultForm());
    form.id = undefined;
  }
}

watch(
  () => props.visible,
  val => {
    if (val) initForm();
  }
);

function onPickProduct(row: SalesItem) {
  const product = products.find(item => item.code === row.productCode);
  if (!product) return;
  row.productName = product.name;
  row.spec = product.spec;
  row.drawingNo = product.drawing;
  row.material = product.material;
}

function addItem() {
  form.items.push(emptyItem());
}

function removeItem(index: number) {
  if (form.items.length === 1) {
    message("订单至少要留一条明细", { type: "warning" });
    return;
  }
  form.items.splice(index, 1);
}

function rowAmount(row: SalesItem) {
  return Number(row.qty || 0) * Number(row.price || 0);
}

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  const invalid = form.items.find(
    item => !item.productCode || Number(item.qty) <= 0
  );
  if (invalid) {
    message("每条明细都要选产品，数量要大于 0", { type: "warning" });
    return;
  }
  submitting.value = true;
  try {
    const { code, message: msg } = await saveSalesOrder({
      ...form,
      items: form.items.map(item => ({
        ...item,
        amount: rowAmount(item)
      }))
    });
    message(msg, { type: code === 0 ? "success" : "error" });
    if (code === 0) {
      dialogVisible.value = false;
      emit("submitted");
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    :title="form.id ? '编辑销售订单' : '新建销售订单'"
    width="1060px"
    destroy-on-close
    append-to-body
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="客户" prop="customer">
            <el-select
              v-model="form.customer"
              placeholder="选择或输入客户"
              filterable
              allow-create
              default-first-option
              class="w-full"
            >
              <el-option
                v-for="item in customers"
                :key="item"
                :label="item"
                :value="item"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="联系人">
            <el-input v-model="form.contact" placeholder="客户对接人" />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="客户单号">
            <el-input
              v-model="form.customerPo"
              placeholder="客户自己的采购单号"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="下单日期">
            <el-date-picker
              v-model="form.orderDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="交期" prop="deliveryDate">
            <el-date-picker
              v-model="form.deliveryDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="客户要求的交货日期"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="业务员">
            <el-select
              v-model="form.salesman"
              placeholder="选择业务员"
              filterable
              allow-create
              class="w-full"
            >
              <el-option
                v-for="item in salesmen"
                :key="item"
                :label="item"
                :value="item"
              />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item label="订单明细">
        <div class="w-full">
          <el-table :data="form.items" size="small" table-layout="auto" border>
            <el-table-column type="index" label="#" width="46" align="center" />
            <el-table-column label="产品" min-width="220">
              <template #default="{ row }">
                <el-select
                  v-model="row.productCode"
                  placeholder="选择产品"
                  filterable
                  class="w-full"
                  @change="onPickProduct(row as any)"
                >
                  <el-option
                    v-for="item in products"
                    :key="item.code"
                    :label="`${item.name}（${item.code}）`"
                    :value="item.code"
                  />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column prop="spec" label="规格" min-width="110" />
            <el-table-column prop="drawingNo" label="图号" min-width="120" />
            <el-table-column label="数量" width="120">
              <template #default="{ row }">
                <el-input-number
                  v-model="row.qty"
                  :min="1"
                  :step="10"
                  size="small"
                  controls-position="right"
                  class="w-full!"
                />
              </template>
            </el-table-column>
            <el-table-column label="单价" width="120">
              <template #default="{ row }">
                <el-input-number
                  v-model="row.price"
                  :min="0"
                  :step="10"
                  size="small"
                  controls-position="right"
                  class="w-full!"
                />
              </template>
            </el-table-column>
            <el-table-column label="金额" width="110" align="right">
              <template #default="{ row }">
                {{ rowAmount(row as any).toLocaleString("zh-CN") }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="80" align="center">
              <template #default="{ $index }">
                <el-button
                  link
                  type="danger"
                  size="small"
                  @click="removeItem($index)"
                >
                  移除
                </el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-button class="mt-2" size="small" @click="addItem">
            + 添加明细行
          </el-button>
        </div>
      </el-form-item>

      <el-form-item label="合计">
        <span class="text-sm">
          共 {{ form.items.length }} 项 · {{ totalQty }} 件 · 金额
          <b class="text-[#409eff]">{{
            totalAmount.toLocaleString("zh-CN")
          }}</b>
          元
        </span>
      </el-form-item>

      <el-form-item label="备注">
        <el-input
          v-model="form.remark"
          type="textarea"
          :rows="2"
          placeholder="包装要求、送货地址、特殊约定等"
        />
      </el-form-item>

      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="保存后是草稿状态；确认之后才能转生产工单，转单时会按明细逐条生成工单，交期直接带到工单的计划完工日期。"
      />
    </el-form>

    <template #footer>
      <el-button @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        保存
      </el-button>
    </template>
  </el-dialog>
</template>
