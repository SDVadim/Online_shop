export type Role = 'USER' | 'ADMIN'
export type Money = string | number
export type OrderStatus = 'CREATED' | 'IN_PROCESS' | 'FINISHED'

export interface Category {
  id: number
  name: string
}

export interface CategoryInput {
  name: string
}

export interface Product {
  id: number
  name: string
  price: Money
  categoryId: number
}

export interface ProductInput {
  name: string
  price: number
  categoryId: number
}

export interface CartItem {
  productId: number
  quantity: number
  lineTotal: Money
}

export interface Cart {
  items: CartItem[]
  totalPrice: Money
}

export interface OrderItem {
  productId: number | null
  productName: string
  price: Money
  quantity: number
}

export interface Order {
  id: number
  time: string
  totalPrice: Money
  status: OrderStatus
  orderItems: OrderItem[]
}

export interface Profile {
  name: string
  email: string
  // Текущий GET /users/me роли не возвращает; поле оставлено опциональным для совместимости,
  // если backend позднее начнёт её передавать.
  role?: Role
}

export interface RegistrationInput {
  name: string
  email: string
  password: string
}

export interface LoginInput {
  email: string
  password: string
}

export interface ApiErrorPayload {
  timestamp?: string
  status?: number
  message?: string
  path?: string
  fieldErrors?: Record<string, string>
}

export interface CsrfToken {
  headerName: string
  parameterName: string
  token: string
}
