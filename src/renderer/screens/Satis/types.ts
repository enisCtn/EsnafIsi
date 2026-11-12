import type { Product } from '../../../shared/api-types'

export interface BasketItem {
  product: Product
  qtyMilli: number
  unitPriceKurus: number
}
