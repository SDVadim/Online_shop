import type {
  ApiErrorPayload,
  Cart,
  Category,
  CategoryInput,
  CsrfToken,
  LoginInput,
  Order,
  Product,
  ProductInput,
  Profile,
  RegistrationInput,
} from './types'

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string>

  constructor(message: string, status = 0, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

let csrfToken: CsrfToken | null = null

const isJson = (response: Response) => response.headers.get('content-type')?.includes('application/json') ?? false

const readError = async (response: Response): Promise<ApiError> => {
  if (isJson(response)) {
    const payload = await response.json() as ApiErrorPayload
    return new ApiError(payload.message || 'Сервер вернул ошибку.', response.status, payload.fieldErrors ?? {})
  }

  if (response.status === 401 || response.status === 403 || response.type === 'opaqueredirect') {
    return new ApiError('Нужен вход в аккаунт или сессия уже завершена.', response.status)
  }

  return new ApiError(`Запрос не выполнен (HTTP ${response.status}).`, response.status)
}

const fetchJson = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const response = await fetch(path, { credentials: 'include', ...init })
  if (!response.ok) throw await readError(response)
  if (!isJson(response)) {
    if (response.redirected || response.headers.get('content-type')?.includes('text/html')) {
      throw new ApiError('Нужен вход в аккаунт или сессия уже завершена.', 401)
    }
    throw new ApiError('Сервер вернул ответ не в JSON-формате. Проверьте адрес backend.', response.status)
  }
  return response.json() as Promise<T>
}

export const refreshCsrfToken = async (): Promise<CsrfToken> => {
  const token = await fetchJson<CsrfToken>('/csrf')
  csrfToken = token
  return token
}

const csrfHeaders = async (): Promise<Headers> => {
  const token = csrfToken ?? await refreshCsrfToken()
  return new Headers({ [token.headerName]: token.token })
}

const unsafeJson = async <T>(path: string, init: RequestInit): Promise<T> => {
  const headers = await csrfHeaders()
  if (init.headers) new Headers(init.headers).forEach((value, key) => headers.set(key, value))
  return fetchJson<T>(path, { ...init, headers })
}

const unsafeNoContent = async (path: string, init: RequestInit): Promise<void> => {
  const headers = await csrfHeaders()
  if (init.headers) new Headers(init.headers).forEach((value, key) => headers.set(key, value))
  const response = await fetch(path, { credentials: 'include', redirect: 'manual', ...init, headers })
  const redirectResponse = response.status >= 300 && response.status < 400
  if (!response.ok && !redirectResponse && response.type !== 'opaqueredirect') throw await readError(response)
}

const jsonRequest = (method: 'POST' | 'PUT', body: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})

export const api = {
  getCategories: () => fetchJson<Category[]>('/api/categories'),
  getProducts: () => fetchJson<Product[]>('/api/products'),
  getProductsByCategory: (categoryId: number) => fetchJson<Product[]>(`/api/products/category/${categoryId}`),
  getProduct: (productId: number) => fetchJson<Product>(`/api/products/${productId}`),
  getProfile: () => fetchJson<Profile>('/users/me'),
  getCart: () => fetchJson<Cart>('/api/cart'),
  getOrders: () => fetchJson<Order[]>('/api/orders'),
  getOrder: (orderId: number) => fetchJson<Order>(`/api/orders/${orderId}`),
  createOrder: () => unsafeJson<Order>('/api/orders', { method: 'POST' }),
  register: (input: RegistrationInput) => unsafeJson<Profile>('/auth/register', jsonRequest('POST', input)),
  async login(input: LoginInput): Promise<Profile> {
    await unsafeNoContent('/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: new URLSearchParams({ username: input.email.trim(), password: input.password }),
    })
    // Spring Security rotates the session on authentication, so the old CSRF token is not reused.
    await refreshCsrfToken()
    return this.getProfile()
  },
  async logout(): Promise<void> {
    await unsafeNoContent('/logout', { method: 'POST' })
    csrfToken = null
  },
  incrementCartItem: (productId: number) => unsafeJson<Cart>(`/api/cart/items/${productId}/increment`, { method: 'POST' }),
  decrementCartItem: (productId: number) => unsafeJson<Cart>(`/api/cart/items/${productId}/decrement`, { method: 'POST' }),
  removeCartItem: (productId: number) => unsafeJson<Cart>(`/api/cart/items/${productId}`, { method: 'DELETE' }),
  clearCart: () => unsafeJson<Cart>('/api/cart/items', { method: 'DELETE' }),
  createCategory: (input: CategoryInput) => unsafeJson<number>('/api/categories/add', jsonRequest('POST', input)),
  updateCategory: (categoryId: number, input: CategoryInput) => unsafeJson<Category>(`/api/categories/${categoryId}`, jsonRequest('PUT', input)),
  deleteCategory: (categoryId: number) => unsafeNoContent(`/api/categories/${categoryId}`, { method: 'DELETE' }),
  createProduct: (input: ProductInput) => unsafeJson<number>('/api/products/add', jsonRequest('POST', input)),
  updateProduct: (productId: number, input: ProductInput) => unsafeJson<Product>(`/api/products/${productId}`, jsonRequest('PUT', input)),
  deleteProduct: (productId: number) => unsafeNoContent(`/api/products/${productId}`, { method: 'DELETE' }),
}
