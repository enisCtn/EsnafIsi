import type {
  Product,
  ProductInput,
  ProductWithStock
} from '../server/services/products'
import type { Batch } from '../server/services/stock'
import type { Customer, CustomerWithBalance, LedgerRow } from '../server/services/customers'
import type { SaleResult, SaleSummary } from '../server/services/sales'
import type { RefundResult } from '../server/services/refunds'
import type { Expense } from '../server/services/expenses'
import type { CashSession, ZReport } from '../server/services/cash'
import type { AlertsResult } from '../server/services/alerts'
import type { RangeReport } from '../server/services/reports'

export type {
  Product,
  ProductInput,
  ProductWithStock,
  Batch,
  Customer,
  CustomerWithBalance,
  LedgerRow,
  SaleResult,
  SaleSummary,
  RefundResult,
  Expense,
  CashSession,
  ZReport,
  AlertsResult,
  RangeReport
}

export interface ApiErrorResponse {
  error: string
  message: string
}
