import type { Cart, Category, Product } from './types'

export const demoCategories: Category[] = [
  { id: 1, name: 'Для дома' },
  { id: 2, name: 'Для учебы' },
  { id: 3, name: 'Мелочи на каждый день' },
]

export const demoProducts: Product[] = [
  { id: 1, name: 'Настольная лампа «Тихий свет»', price: '1590.00', categoryId: 1 },
  { id: 2, name: 'Плед из хлопка', price: '2490.00', categoryId: 1 },
  { id: 3, name: 'Блокнот в точку', price: '390.00', categoryId: 2 },
  { id: 4, name: 'Набор цветных маркеров', price: '760.00', categoryId: 2 },
  { id: 5, name: 'Термокружка', price: '1190.00', categoryId: 3 },
  { id: 6, name: 'Холщовая сумка', price: '690.00', categoryId: 3 },
]

let demoCart: Cart = { items: [], totalPrice: '0.00' }

const priceFor = (productId: number) => demoProducts.find((product) => product.id === productId)?.price ?? '0.00'

const recompute = (items: Cart['items']): Cart => {
  // This mock is intentionally isolated from the real API. The production cart trusts server totals only.
  const total = items.reduce((sum, item) => sum + Number(item.lineTotal), 0)
  return { items, totalPrice: total.toFixed(2) }
}

export const demoCartApi = {
  get(): Cart {
    return demoCart
  },
  increment(productId: number): Cart {
    const existing = demoCart.items.find((item) => item.productId === productId)
    if (existing) {
      const quantity = existing.quantity + 1
      const items = demoCart.items.map((item) =>
        item.productId === productId
          ? { ...item, quantity, lineTotal: (Number(priceFor(productId)) * quantity).toFixed(2) }
          : item,
      )
      demoCart = recompute(items)
    } else {
      demoCart = recompute([...demoCart.items, { productId, quantity: 1, lineTotal: priceFor(productId) }])
    }
    return demoCart
  },
  decrement(productId: number): Cart {
    const existing = demoCart.items.find((item) => item.productId === productId)
    if (!existing) return demoCart
    const items = existing.quantity === 1
      ? demoCart.items.filter((item) => item.productId !== productId)
      : demoCart.items.map((item) => item.productId === productId
        ? { ...item, quantity: item.quantity - 1, lineTotal: (Number(priceFor(productId)) * (item.quantity - 1)).toFixed(2) }
        : item)
    demoCart = recompute(items)
    return demoCart
  },
  remove(productId: number): Cart {
    demoCart = recompute(demoCart.items.filter((item) => item.productId !== productId))
    return demoCart
  },
  clear(): Cart {
    demoCart = { items: [], totalPrice: '0.00' }
    return demoCart
  },
}
