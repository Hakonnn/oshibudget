export type Category =
  | '一般周邊'
  | '生日／周年套組'
  | '簽名商品'
  | '模型／公仔'
  | '演唱會門票'
  | '演唱會周邊'
  | '其他娛樂消費'

export type OrderKind = 'regular' | 'preorder'

export type PaymentStatus =
  | 'unpaid'
  | 'deposit_paid'
  | 'partial'
  | 'paid_off'
  | 'cancelled'

export type DeliveryStatus =
  | 'not_shipped'
  | 'shipped'
  | 'arrived'
  | 'cancelled'

export type PaymentType = 'full' | 'deposit' | 'partial' | 'balance' | 'refund'

export interface Order {
  id: string
  kind: OrderKind
  name: string
  oshiId?: string
  category: Category
  originalPrice: number
  currency: string
  exchangeRate: number
  convertedPriceTwd: number
  shippingTwd: number
  proxyFeeTwd: number
  customsTwd: number
  otherFeeTwd: number
  totalCostTwd: number
  orderDate: string // 格式: YYYY-MM-DD
  paymentStatus: PaymentStatus
  expectedBalanceDate?: string
  expectedReleaseDate?: string
  deliveryStatus: DeliveryStatus
  note: string
}

export interface Payment {
  id: string
  orderId: string
  type: PaymentType
  amountTwd: number // 退款可為負數
  paidDate: string // 格式: YYYY-MM-DD
  paymentMethod: string
  note: string
}

export interface MonthlyBudget {
  monthKey: string // 格式: YYYY-MM
  amountTwd: number
  note?: string
}

export interface BudgetSummary {
  monthBudgetTwd: number       // 當月設定預算
  monthPaidTwd: number         // 當月已付款金額
  monthUsageRate: number       // 當月預算使用比例（例如 0.5 代表 50%）
  cumulativeBudgetTwd: number  // 歷月預算累積
  cumulativePaidTwd: number    // 歷月累積已付款
  unpaidCommitmentTwd: number  // 尚未付款的預購承諾金額
  availableBudgetTwd: number   // 目前可用預算（可能為負數）
  overspentTwd: number         // 超支金額（未超支時為 0）
  yearBudgetTwd: number        // 年度總預算
  yearPaidTwd: number          // 年度累積支出
  yearRemainingTwd: number     // 剩餘年度額度
}

export interface Oshi {
  id: string
  name: string
  color: string // 代表色，例如 '#6366f1'
  avatarDataUrl?: string
  createdAt: string
}

export interface AppSettings {
  defaultMonthlyBudgetTwd: number
  budgetStartMonth: string // 格式: YYYY-MM
  theme: 'light' | 'dark' | 'system'
  lastBackupAt?: string
}