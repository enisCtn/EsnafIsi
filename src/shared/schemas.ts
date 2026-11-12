import { z } from 'zod'
import {
  Unit,
  PaymentMethod,
  MovementType,
  ExpenseCategory,
  MoneySource
} from './enums'

export const ProductCreateSchema = z.object({
  name: z.string().min(1),
  barcode: z.string().nullish(),
  unit: z.enum(Unit),
  salePriceKurus: z.number().int().min(0),
  lastCostKurus: z.number().int().min(0).optional(),
  minStockMilli: z.number().int().min(0).optional(),
  isQuickKey: z.boolean().optional(),
  quickKeyOrder: z.number().int().nullish(),
  quickKeyColor: z.string().nullish(),
  isActive: z.boolean().optional()
})

export const ProductPatchSchema = ProductCreateSchema.partial()

export const StockReceiveSchema = z.object({
  supplierId: z.number().int().nullish(),
  items: z
    .array(
      z.object({
        productId: z.number().int(),
        qtyMilli: z.number().int().positive(),
        unitCostKurus: z.number().int().min(0),
        expiryDate: z.string().nullish()
      })
    )
    .min(1)
})

export const StockConsumeBatchSchema = z.object({
  qtyMilli: z.number().int().positive(),
  type: z.enum(['TEDARIKCI_IADE', 'FIRE'])
})

export const StockAdjustSchema = z.object({
  productId: z.number().int(),
  countedMilli: z.number().int().min(0),
  note: z.string().nullish()
})

export const SupplierCreateSchema = z.object({
  name: z.string().min(1),
  phone: z.string().nullish()
})

export const SaleCreateSchema = z.object({
  customerId: z.number().int().nullish(),
  items: z
    .array(
      z.object({
        productId: z.number().int(),
        qtyMilli: z.number().int().positive(),
        unitPriceKurus: z.number().int().min(0).optional()
      })
    )
    .min(1),
  payments: z
    .array(
      z.object({
        method: z.enum(PaymentMethod),
        amountKurus: z.number().int().positive()
      })
    )
    .min(1)
})

export const RefundCreateSchema = z.object({
  items: z
    .array(
      z.object({
        saleItemId: z.number().int(),
        qtyMilli: z.number().int().positive()
      })
    )
    .min(1),
  method: z.enum(PaymentMethod)
})

export const CustomerCreateSchema = z.object({
  name: z.string().min(1),
  phone: z.string().nullish(),
  note: z.string().nullish(),
  creditLimitKurus: z.number().int().nullish()
})

export const CustomerPatchSchema = CustomerCreateSchema.partial().extend({
  isActive: z.boolean().optional()
})

export const CustomerPaymentSchema = z.object({
  amountKurus: z.number().int().positive(),
  method: z.enum(['NAKIT', 'KART']),
  note: z.string().nullish()
})

export const ExpenseCreateSchema = z.object({
  category: z.enum(ExpenseCategory),
  amountKurus: z.number().int().positive(),
  source: z.enum(MoneySource),
  note: z.string().nullish()
})

export const IkramCreateSchema = z.object({
  productId: z.number().int(),
  qtyMilli: z.number().int().positive(),
  note: z.string().nullish()
})

export const WithdrawalCreateSchema = z.object({
  amountKurus: z.number().int().positive(),
  note: z.string().nullish()
})

export const CashOpenSchema = z.object({
  openingFloatKurus: z.number().int().min(0)
})

export const CashCloseSchema = z.object({
  countedCashKurus: z.number().int().min(0)
})

export const SettingsUpdateSchema = z.record(z.string(), z.any())
