import { FormEvent, useEffect, useRef, useState } from 'react'
import { ApiError, api } from './api'
import { AdminScreen } from './AdminScreen'
import { demoCartApi, demoCategories, demoProducts } from './demo'
import { OrdersScreen } from './OrdersScreen'
import type { Cart, Category, LoginInput, Order, Product, Profile, RegistrationInput } from './types'

type Screen = 'catalog' | 'cart' | 'auth' | 'profile' | 'orders' | 'admin'
type Notice = { tone: 'success' | 'error' | 'info'; text: string } | null

const isDemoMode = import.meta.env.VITE_DEMO_MODE === 'true'
const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2 })
const formatMoney = (value: string | number) => money.format(Number(value))

const formatError = (error: unknown) => error instanceof ApiError ? error.message : 'Не удалось связаться с сервером. Проверьте, что backend запущен на порту 8080.'

export default function App() {
  const [screen, setScreen] = useState<Screen>('catalog')
  const [categories, setCategories] = useState<Category[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [productIndex, setProductIndex] = useState<Map<number, Product>>(() => new Map())
  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [sessionChecked, setSessionChecked] = useState(isDemoMode)
  const [cart, setCart] = useState<Cart | null>(isDemoMode ? demoCartApi.get() : null)
  const [cartLoading, setCartLoading] = useState(false)
  const [cartError, setCartError] = useState<string | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState<string | null>(null)
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [orderDetailsLoading, setOrderDetailsLoading] = useState(false)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(isDemoMode ? { tone: 'info', text: 'Демонстрационный режим: каталог и корзина работают на локальных mock-данных. Запросы к backend не отправляются.' } : null)
  const requestCounter = useRef(0)
  const operationLock = useRef(false)

  const productById = productIndex
  const itemCount = cart?.items.reduce((count, item) => count + item.quantity, 0) ?? 0

  const loadCatalog = async (categoryId: number | null = activeCategoryId) => {
    const requestId = ++requestCounter.current
    setCatalogLoading(true)
    setCatalogError(null)
    try {
      if (isDemoMode) {
        const nextProducts = categoryId === null ? demoProducts : demoProducts.filter((product) => product.categoryId === categoryId)
        setCategories(demoCategories)
        setProducts(nextProducts)
        setProductIndex((previous) => new Map([...previous, ...nextProducts.map((product) => [product.id, product] as const)]))
      } else {
        const [loadedCategories, nextProducts] = await Promise.all([
          api.getCategories(),
          categoryId === null ? api.getProducts() : api.getProductsByCategory(categoryId),
        ])
        if (requestId !== requestCounter.current) return
        setCategories(loadedCategories)
        setProducts(nextProducts)
        setProductIndex((previous) => new Map([...previous, ...nextProducts.map((product) => [product.id, product] as const)]))
      }
    } catch (error) {
      if (requestId !== requestCounter.current) return
      if (categoryId !== null && error instanceof ApiError && error.status === 404) {
        setActiveCategoryId(null)
        await loadCatalog(null)
        return
      }
      setCatalogError(formatError(error))
    } finally {
      if (requestId === requestCounter.current) setCatalogLoading(false)
    }
  }

  const loadCart = async () => {
    if (isDemoMode) {
      setCart(demoCartApi.get())
      return
    }
    setCartLoading(true)
    setCartError(null)
    try {
      setCart(await api.getCart())
    } catch (error) {
      setCartError(formatError(error))
    } finally {
      setCartLoading(false)
    }
  }

  const loadOrders = async () => {
    if (isDemoMode || !profile) return
    setOrdersLoading(true)
    setOrdersError(null)
    try {
      const nextOrders = await api.getOrders()
      setOrders(nextOrders)
      setSelectedOrder((current) => current ? nextOrders.find((order) => order.id === current.id) ?? null : null)
    } catch (error) {
      setOrdersError(formatError(error))
      handleApiError(error)
    } finally {
      setOrdersLoading(false)
    }
  }

  useEffect(() => { void loadCatalog(null) }, [])

  useEffect(() => {
    if (isDemoMode) return
    let cancelled = false
    void api.getProfile()
      .then(async (currentProfile) => {
        if (cancelled) return
        setProfile(currentProfile)
        await loadCart()
      })
      .catch(() => undefined)
      .finally(() => { if (!cancelled) setSessionChecked(true) })
    return () => { cancelled = true }
  }, [])

  const chooseCategory = (categoryId: number | null) => {
    setActiveCategoryId(categoryId)
    void loadCatalog(categoryId)
  }

  const handleApiError = (error: unknown) => {
    const text = formatError(error)
    setNotice({ tone: 'error', text })
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      setProfile(null)
      setCart(null)
      setOrders([])
      setSelectedOrder(null)
      setScreen('auth')
    }
  }

  const mutateCart = async (action: string, run: () => Promise<Cart> | Cart) => {
    if (operationLock.current) return
    operationLock.current = true
    setBusyAction(action)
    setCartError(null)
    try {
      // For the backend, every operation replaces local state with its complete CartResponse.
      setCart(await run())
    } catch (error) {
      setCartError(formatError(error))
      handleApiError(error)
    } finally {
      operationLock.current = false
      setBusyAction(null)
    }
  }

  const addToCart = (productId: number) => {
    if (!isDemoMode && !profile) {
      setNotice({ tone: 'info', text: 'Чтобы добавить товар в корзину, сначала войдите в аккаунт.' })
      setScreen('auth')
      return
    }
    void mutateCart(`add:${productId}`, () => isDemoMode ? demoCartApi.increment(productId) : api.incrementCartItem(productId))
  }

  const login = async (input: LoginInput) => {
    if (isDemoMode || operationLock.current) return
    operationLock.current = true
    setBusyAction('login')
    try {
      const nextProfile = await api.login(input)
      setProfile(nextProfile)
      setNotice({ tone: 'success', text: `Рады видеть, ${nextProfile.name}. Сессия открыта.` })
      await loadCart()
      setScreen('catalog')
    } catch (error) {
      handleApiError(error)
      throw error
    } finally {
      operationLock.current = false
      setBusyAction(null)
    }
  }

  const register = async (input: RegistrationInput) => {
    if (isDemoMode || operationLock.current) return
    operationLock.current = true
    setBusyAction('register')
    try {
      await api.register(input)
      setNotice({ tone: 'success', text: 'Аккаунт создан. Теперь войдите с указанной почтой и паролем.' })
    } catch (error) {
      handleApiError(error)
      throw error
    } finally {
      operationLock.current = false
      setBusyAction(null)
    }
  }

  const logout = async () => {
    if (operationLock.current) return
    operationLock.current = true
    setBusyAction('logout')
    try {
      await api.logout()
      setProfile(null)
      setCart(null)
      setOrders([])
      setSelectedOrder(null)
      setNotice({ tone: 'success', text: 'Вы вышли из аккаунта.' })
      setScreen('catalog')
    } catch (error) {
      handleApiError(error)
    } finally {
      operationLock.current = false
      setBusyAction(null)
    }
  }

  const showOrders = () => {
    if (!isDemoMode && !profile) {
      setNotice({ tone: 'info', text: 'Чтобы увидеть заказы, сначала войдите в аккаунт.' })
      setScreen('auth')
      return
    }
    setScreen('orders')
    void loadOrders()
  }

  const openOrder = async (orderId: number) => {
    if (isDemoMode || orderDetailsLoading) return
    setOrderDetailsLoading(true)
    setOrdersError(null)
    try {
      const order = await api.getOrder(orderId)
      setSelectedOrder(order)
      setOrders((previous) => previous.map((item) => item.id === order.id ? order : item))
    } catch (error) {
      setOrdersError(formatError(error))
      handleApiError(error)
    } finally {
      setOrderDetailsLoading(false)
    }
  }

  const placeOrder = async () => {
    if (!profile) {
      setScreen('auth')
      return
    }
    if (!cart || cart.items.length === 0 || operationLock.current) return
    operationLock.current = true
    setBusyAction('create-order')
    setCartError(null)
    try {
      const order = await api.createOrder()
      setOrders((previous) => [order, ...previous.filter((item) => item.id !== order.id)])
      setSelectedOrder(order)
      setNotice({ tone: 'success', text: `Заказ №${order.id} создан. Его статус и итог подтверждены сервером.` })
      await loadCart()
      setScreen('orders')
    } catch (error) {
      setCartError(formatError(error))
      handleApiError(error)
    } finally {
      operationLock.current = false
      setBusyAction(null)
    }
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Перейти к содержанию</a>
      <header className="site-header">
        <button className="brand" onClick={() => setScreen('catalog')} aria-label="Лавка: открыть каталог">
          <span className="brand-mark" aria-hidden="true">л</span>
          <span>Лавка</span>
          <small>учебный магазин</small>
        </button>
        <nav className="main-nav" aria-label="Основная навигация">
          <NavButton active={screen === 'catalog'} onClick={() => setScreen('catalog')}>Каталог</NavButton>
          <NavButton active={screen === 'orders'} onClick={showOrders}>Заказы</NavButton>
          {profile?.role === 'ADMIN' && <NavButton active={screen === 'admin'} onClick={() => setScreen('admin')}>Управление</NavButton>}
          {profile ? (
            <NavButton active={screen === 'profile'} onClick={() => setScreen('profile')}>Профиль</NavButton>
          ) : (
            <NavButton active={screen === 'auth'} onClick={() => setScreen('auth')}>Войти</NavButton>
          )}
        </nav>
        <button className="cart-trigger" onClick={() => setScreen('cart')} aria-label={`Корзина: ${itemCount} шт.`}>
          <CartIcon />
          <span>Корзина</span>
          <b>{itemCount}</b>
        </button>
      </header>

      {isDemoMode && <div className="demo-banner"><span>Демо</span> Каталог и корзина используют локальные mock-ответы. Вход, заказы и управление отключены.</div>}
      {notice && <div className={`notice notice--${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
        <span>{notice.text}</span><button onClick={() => setNotice(null)} aria-label="Закрыть сообщение">×</button>
      </div>}

      <main id="main-content" className="page-content">
        {!sessionChecked && <div className="session-check"><span className="spinner" /> Проверяем сессию…</div>}
        {screen === 'catalog' && <CatalogScreen
          categories={categories}
          products={products}
          selectedCategoryId={activeCategoryId}
          loading={catalogLoading}
          error={catalogError}
          profile={profile}
          cart={cart}
          busyAction={busyAction}
          onCategory={chooseCategory}
          onRetry={() => void loadCatalog(activeCategoryId)}
          onAdd={addToCart}
          onOpenCart={() => setScreen('cart')}
        />}
        {screen === 'cart' && <CartScreen
          cart={cart}
          products={productById}
          loading={cartLoading}
          error={cartError}
          busyAction={busyAction}
          isDemo={isDemoMode}
          isSignedIn={Boolean(profile)}
          onRetry={() => void loadCart()}
          onBack={() => setScreen('catalog')}
          onLogin={() => setScreen('auth')}
          onIncrement={(id) => void mutateCart(`increase:${id}`, () => isDemoMode ? demoCartApi.increment(id) : api.incrementCartItem(id))}
          onDecrement={(id) => void mutateCart(`decrease:${id}`, () => isDemoMode ? demoCartApi.decrement(id) : api.decrementCartItem(id))}
          onRemove={(id) => void mutateCart(`remove:${id}`, () => isDemoMode ? demoCartApi.remove(id) : api.removeCartItem(id))}
          onClear={() => void mutateCart('clear', () => isDemoMode ? demoCartApi.clear() : api.clearCart())}
          onOrder={() => void placeOrder()}
        />}
        {screen === 'auth' && <AuthScreen isDemo={isDemoMode} loading={busyAction === 'login' || busyAction === 'register'} onLogin={login} onRegister={register} />}
        {screen === 'profile' && <ProfileScreen profile={profile} loading={busyAction === 'logout'} onLogout={() => void logout()} onCatalog={() => setScreen('catalog')} />}
        {screen === 'orders' && <OrdersScreen profile={profile} orders={orders} selectedOrder={selectedOrder} loading={ordersLoading} detailsLoading={orderDetailsLoading} error={ordersError} onRetry={() => void loadOrders()} onOpenOrder={(id) => void openOrder(id)} onCatalog={() => setScreen('catalog')} />}
        {screen === 'admin' && <AdminScreen profile={profile} onCatalogChanged={() => loadCatalog(activeCategoryId)} />}
      </main>

      <footer className="site-footer">Интерфейс для проверки учебного Spring Boot API · цены и итоги подтверждает сервер</footer>
    </div>
  )
}

function NavButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return <button className={active ? 'nav-button is-active' : 'nav-button'} onClick={onClick}>{children}</button>
}

function CatalogScreen({
  categories, products, selectedCategoryId, loading, error, profile, cart, busyAction, onCategory, onRetry, onAdd, onOpenCart,
}: {
  categories: Category[]; products: Product[]; selectedCategoryId: number | null; loading: boolean; error: string | null
  profile: Profile | null; cart: Cart | null; busyAction: string | null; onCategory: (id: number | null) => void; onRetry: () => void
  onAdd: (id: number) => void; onOpenCart: () => void
}) {
  const cartQuantityByProduct = new Map(cart?.items.map((item) => [item.productId, item.quantity]) ?? [])
  return <>
    <section className="catalog-intro">
      <div>
        <p className="section-kicker">Витрина</p>
        <h1>Выбирайте вещи,<br />а не сложные формы.</h1>
        <p className="intro-copy">Каталог берёт категории и товары из вашего backend. Корзина доступна после входа и всегда получает итог от сервера.</p>
      </div>
      <div className="catalog-note" aria-label="Статус API каталога">
        <span className="pulse" /> API каталога
        <strong>{loading ? 'обновляется' : error ? 'недоступен' : 'готов'}</strong>
      </div>
    </section>

    <section className="catalog-layout" aria-label="Каталог">
      <aside className="category-panel">
        <h2>Категории</h2>
        <button className={selectedCategoryId === null ? 'category-button is-selected' : 'category-button'} onClick={() => onCategory(null)}>Все товары</button>
        {categories.map((category) => <button key={category.id} className={selectedCategoryId === category.id ? 'category-button is-selected' : 'category-button'} onClick={() => onCategory(category.id)}>{category.name}</button>)}
      </aside>
      <div className="product-region" aria-live="polite">
        {loading && <LoadingState label="Загружаем каталог" />}
        {!loading && error && <ErrorState message={error} retry={onRetry} />}
        {!loading && !error && products.length === 0 && <EmptyState title="Здесь пока нет товаров" text="В этой категории сервер ещё не вернул позиции." />}
        {!loading && !error && products.length > 0 && <div className="products-grid">
          {products.map((product, index) => <ProductCard
            key={product.id}
            product={product}
            tone={index % 3}
            count={cartQuantityByProduct.get(product.id) ?? 0}
            isPending={busyAction === `add:${product.id}`}
            signedIn={Boolean(profile)}
            onAdd={() => onAdd(product.id)}
          />)}
        </div>}
      </div>
      <aside className="receipt-preview">
        <p className="receipt-title">Ваша корзина</p>
        <div className="receipt-rule" />
        {cart && cart.items.length > 0 ? <>
          <p className="receipt-count">Позиций: {cart.items.reduce((sum, item) => sum + item.quantity, 0)}</p>
          <strong>{formatMoney(cart.totalPrice)}</strong>
          <button className="outline-button" onClick={onOpenCart}>Открыть корзину</button>
        </> : <p className="receipt-empty">Добавьте товар — здесь появится итог.</p>}
      </aside>
    </section>
  </>
}

function ProductCard({ product, tone, count, isPending, signedIn, onAdd }: { product: Product; tone: number; count: number; isPending: boolean; signedIn: boolean; onAdd: () => void }) {
  return <article className={`product-card product-card--${tone}`}>
    <div className="product-illustration" aria-hidden="true"><span>{product.name.slice(0, 1)}</span></div>
    <div className="product-copy">
      <h3>{product.name}</h3>
      <p>{formatMoney(product.price)}</p>
    </div>
    <div className="product-action">
      {count > 0 && <span className="in-cart">В корзине: {count}</span>}
      <button className="add-button" onClick={onAdd} disabled={isPending}>
        {isPending ? 'Добавляем…' : signedIn ? 'В корзину' : 'Войти и добавить'}
      </button>
    </div>
  </article>
}

function CartScreen({ cart, products, loading, error, busyAction, isDemo, isSignedIn, onRetry, onBack, onLogin, onIncrement, onDecrement, onRemove, onClear, onOrder }: {
  cart: Cart | null; products: Map<number, Product>; loading: boolean; error: string | null; busyAction: string | null; isDemo: boolean; isSignedIn: boolean
  onRetry: () => void; onBack: () => void; onLogin: () => void; onIncrement: (id: number) => void; onDecrement: (id: number) => void; onRemove: (id: number) => void; onClear: () => void; onOrder: () => void
}) {
  if (!isDemo && !isSignedIn) return <section className="narrow-screen"><EmptyState title="Корзина привязана к аккаунту" text="Войдите, чтобы получить сохранённую сервером корзину." action="Войти" onAction={onLogin} /></section>
  return <section className="cart-screen">
    <div className="screen-heading"><div><p className="section-kicker">Корзина</p><h1>Ваш список покупок</h1></div><button className="text-button" onClick={onBack}>Вернуться в каталог</button></div>
    {loading && <LoadingState label="Получаем корзину" />}
    {!loading && error && <ErrorState message={error} retry={onRetry} />}
    {!loading && !error && (!cart || cart.items.length === 0) && <EmptyState title="Корзина пока пуста" text="Выберите товары в каталоге — они появятся здесь." action="Открыть каталог" onAction={onBack} />}
    {!loading && !error && cart && cart.items.length > 0 && <div className="cart-layout">
      <div className="cart-lines">
        {cart.items.map((item) => {
          const product = products.get(item.productId)
          const pending = busyAction !== null
          return <article className="cart-line" key={item.productId}>
            <div className="cart-product-mark" aria-hidden="true">{product?.name.slice(0, 1) ?? '?'}</div>
            <div className="cart-item-name"><h2>{product?.name ?? `Товар #${item.productId}`}</h2><span>Идентификатор товара: {item.productId}</span></div>
            <div className="quantity-controls" aria-label={`Количество: ${item.quantity}`}>
              <button disabled={pending} onClick={() => onDecrement(item.productId)} aria-label="Уменьшить количество">−</button>
              <output>{item.quantity}</output>
              <button disabled={pending} onClick={() => onIncrement(item.productId)} aria-label="Увеличить количество">+</button>
            </div>
            <strong className="line-total">{formatMoney(item.lineTotal)}</strong>
            <button className="remove-button" disabled={pending} onClick={() => onRemove(item.productId)}>Удалить</button>
          </article>
        })}
        <button className="text-danger" disabled={busyAction !== null} onClick={onClear}>{busyAction === 'clear' ? 'Очищаем…' : 'Очистить корзину'}</button>
      </div>
      <aside className="order-summary">
        <p>Итого по данным сервера</p>
        <strong>{formatMoney(cart.totalPrice)}</strong>
        <span>Оформление создаёт заказ из текущей корзины. Backend не очищает корзину автоматически.</span>
        <button className="primary-button" onClick={onOrder} disabled={busyAction !== null || isDemo}>{isDemo ? 'Оформление недоступно в демо' : busyAction === 'create-order' ? 'Оформляем…' : 'Оформить заказ'}</button>
      </aside>
    </div>}
  </section>
}

function AuthScreen({ isDemo, loading, onLogin, onRegister }: { isDemo: boolean; loading: boolean; onLogin: (input: LoginInput) => Promise<void>; onRegister: (input: RegistrationInput) => Promise<void> }) {
  const [tab, setTab] = useState<'login' | 'register'>('login')
  const [loginEmail, setLoginEmail] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setFieldError(null)
    const data = new FormData(event.currentTarget)
    try { await onLogin({ email: String(data.get('email')), password: String(data.get('password')) }) } catch { setFieldError('Не удалось выполнить вход. Проверьте почту, пароль и доступность backend.') }
  }
  const submitRegistration = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setFieldError(null)
    const data = new FormData(event.currentTarget)
    const password = String(data.get('password'))
    const email = String(data.get('email'))
    if (password !== String(data.get('passwordConfirm'))) { setFieldError('Пароли не совпадают.'); return }
    try {
      await onRegister({ name: String(data.get('name')), email, password })
      setLoginEmail(email)
      setTab('login')
    } catch (error) { setFieldError(formatError(error)) }
  }
  if (isDemo) return <section className="narrow-screen"><EmptyState title="Вход выключен в демо-режиме" text="Чтобы проверить сессии Spring Security, запустите UI без VITE_DEMO_MODE и backend на localhost:8080." /></section>
  return <section className="auth-screen">
    <div className="auth-intro"><p className="section-kicker">Аккаунт</p><h1>Вход без хранения секретов в браузере.</h1><p>Форма использует стандартный session login Spring Security. Пароль и CSRF-токен живут только во время запроса и не записываются в browser storage.</p></div>
    <div className="auth-card">
      <div className="auth-tabs"><button className={tab === 'login' ? 'is-active' : ''} onClick={() => { setTab('login'); setFieldError(null) }}>Войти</button><button className={tab === 'register' ? 'is-active' : ''} onClick={() => { setTab('register'); setFieldError(null) }}>Создать аккаунт</button></div>
      {fieldError && <p className="form-error" role="alert">{fieldError}</p>}
      {tab === 'login' ? <form key="login" onSubmit={submitLogin} autoComplete="on">
        <label>Электронная почта<input name="email" type="email" autoComplete="username" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} required maxLength={254} /></label>
        <label>Пароль<input name="password" type="password" autoComplete="current-password" required minLength={5} /></label>
        <button className="primary-button" disabled={loading}>{loading ? 'Входим…' : 'Войти'}</button>
      </form> : <form key="register" onSubmit={submitRegistration} autoComplete="on">
        <label>Электронная почта<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label>Имя<input name="name" autoComplete="off" required maxLength={50} /></label>
        <label>Пароль<input name="password" type="password" autoComplete="off" required minLength={5} /></label>
        <label>Повторите пароль<input name="passwordConfirm" type="password" autoComplete="off" required minLength={5} /></label>
        <button className="primary-button" disabled={loading}>{loading ? 'Создаём…' : 'Создать аккаунт'}</button>
      </form>}
    </div>
  </section>
}

function ProfileScreen({ profile, loading, onLogout, onCatalog }: { profile: Profile | null; loading: boolean; onLogout: () => void; onCatalog: () => void }) {
  if (!profile) return <section className="narrow-screen"><EmptyState title="Вы ещё не вошли" text="Профиль появляется после успешного входа в Spring Security." action="Открыть каталог" onAction={onCatalog} /></section>
  return <section className="narrow-screen profile-screen"><p className="section-kicker">Профиль</p><h1>{profile.name}</h1><dl><div><dt>Идентификатор</dt><dd>{profile.id}</dd></div><div><dt>Роль</dt><dd>{profile.role === 'ADMIN' ? 'Администратор' : 'Покупатель'}</dd></div></dl><p className="profile-hint">Endpoint <code>/users/me</code> не возвращает e-mail, поэтому здесь намеренно показаны только реальные поля ответа.</p><button className="secondary-button" onClick={onLogout} disabled={loading}>{loading ? 'Выходим…' : 'Выйти из аккаунта'}</button></section>
}

function LoadingState({ label }: { label: string }) { return <div className="state-card loading-state"><span className="spinner" />{label}…</div> }
function ErrorState({ message, retry }: { message: string; retry: () => void }) { return <div className="state-card error-state" role="alert"><strong>Не удалось получить данные</strong><span>{message}</span><button className="secondary-button" onClick={retry}>Повторить</button></div> }
function EmptyState({ title, text, action, onAction }: { title: string; text: string; action?: string; onAction?: () => void }) { return <div className="state-card empty-state"><div className="empty-mark" aria-hidden="true">□</div><h2>{title}</h2><p>{text}</p>{action && onAction && <button className="primary-button" onClick={onAction}>{action}</button>}</div> }
function CartIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 4h2l2.3 10.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 1.9-1.4L21 8H7" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></svg> }
