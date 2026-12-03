import { FormEvent, useEffect, useRef, useState } from 'react'
import { ApiError, api } from './api'
import type { Category, CategoryInput, Product, ProductInput, Profile } from './types'

type AdminScreenProps = {
  profile: Profile | null
  onCatalogChanged: () => Promise<void>
}

type FieldErrors = Record<string, string>
type AdminTab = 'categories' | 'products'

const formatError = (error: unknown) => error instanceof ApiError ? error.message : 'Не удалось связаться с сервером.'
const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2 })

export function AdminScreen({ profile, onCatalogChanged }: AdminScreenProps) {
  const [tab, setTab] = useState<AdminTab>('categories')
  const [categories, setCategories] = useState<Category[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [editCategory, setEditCategory] = useState<Category | null>(null)
  const [editProduct, setEditProduct] = useState<Product | null>(null)
  const mutationLock = useRef(false)

  const loadAdminData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [nextCategories, nextProducts] = await Promise.all([api.getCategories(), api.getProducts()])
      setCategories(nextCategories)
      setProducts(nextProducts)
    } catch (caught) {
      setError(formatError(caught))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (profile?.role === 'ADMIN') void loadAdminData()
  }, [])

  if (!profile || profile.role !== 'ADMIN') {
    return <section className="narrow-screen"><EmptyState title="Раздел только для администратора" text="Сервер защищает управление товарами и категориями ролью ADMIN. Формы и действия здесь не отображаются для обычного покупателя." /></section>
  }

  const runMutation = async (action: string, work: () => Promise<unknown>, success: string) => {
    if (mutationLock.current) return false
    mutationLock.current = true
    setPending(action)
    setFieldErrors({})
    setSuccessMessage(null)
    try {
      await work()
      await Promise.all([loadAdminData(), onCatalogChanged()])
      setError(null)
      setSuccessMessage(success)
      return true
    } catch (caught) {
      setSuccessMessage(null)
      setError(formatError(caught))
      setFieldErrors(caught instanceof ApiError ? caught.fieldErrors : {})
      return false
    } finally {
      mutationLock.current = false
      setPending(null)
    }
  }

  const categoryInput = (form: HTMLFormElement): CategoryInput | null => {
    const name = String(new FormData(form).get('name')).trim()
    if (!name) { setFieldErrors({ name: 'Укажите название категории.' }); return null }
    return { name }
  }

  const productInput = (form: HTMLFormElement): ProductInput | null => {
    const data = new FormData(form)
    const name = String(data.get('name')).trim()
    const price = Number(data.get('price'))
    const categoryId = Number(data.get('categoryId'))
    const nextErrors: FieldErrors = {}
    if (!name) nextErrors.name = 'Укажите название товара.'
    if (!Number.isFinite(price) || price < 0) nextErrors.price = 'Укажите цену не меньше нуля.'
    if (!Number.isInteger(categoryId) || categoryId <= 0) nextErrors.categoryId = 'Выберите категорию.'
    if (Object.keys(nextErrors).length > 0) { setFieldErrors(nextErrors); return null }
    return { name, price, categoryId }
  }

  const submitNewCategory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const input = categoryInput(event.currentTarget)
    if (!input) return
    if (await runMutation('category-create', () => api.createCategory(input), 'Категория создана.')) event.currentTarget.reset()
  }

  const submitCategoryUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editCategory) return
    const input = categoryInput(event.currentTarget)
    if (!input) return
    if (await runMutation(`category-update-${editCategory.id}`, () => api.updateCategory(editCategory.id, input), 'Категория изменена.')) setEditCategory(null)
  }

  const submitNewProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const input = productInput(event.currentTarget)
    if (!input) return
    if (await runMutation('product-create', () => api.createProduct(input), 'Товар создан.')) event.currentTarget.reset()
  }

  const submitProductUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editProduct) return
    const input = productInput(event.currentTarget)
    if (!input) return
    if (await runMutation(`product-update-${editProduct.id}`, () => api.updateProduct(editProduct.id, input), 'Товар изменён.')) setEditProduct(null)
  }

  const deleteCategory = (category: Category) => {
    if (!window.confirm(`Удалить категорию «${category.name}»?`)) return
    void runMutation(`category-delete-${category.id}`, () => api.deleteCategory(category.id), 'Категория удалена.')
  }

  const deleteProduct = (product: Product) => {
    if (!window.confirm(`Удалить товар «${product.name}»?`)) return
    void runMutation(`product-delete-${product.id}`, () => api.deleteProduct(product.id), 'Товар удалён.')
  }

  const currentFormError = Object.values(fieldErrors)[0]

  return <section className="admin-screen">
    <div className="screen-heading"><div><p className="section-kicker">Управление</p><h1>Витрина магазина</h1></div><button className="text-button" onClick={() => void loadAdminData()} disabled={loading || pending !== null}>Обновить данные</button></div>
    <p className="admin-intro">Видно только аккаунту с ролью ADMIN. Все изменения отправляются в настоящий backend и подтверждаются повторной загрузкой данных.</p>
    <div className="admin-tabs" role="tablist" aria-label="Раздел управления">
      <button role="tab" aria-selected={tab === 'categories'} className={tab === 'categories' ? 'is-active' : ''} onClick={() => { setTab('categories'); setFieldErrors({}) }}>Категории</button>
      <button role="tab" aria-selected={tab === 'products'} className={tab === 'products' ? 'is-active' : ''} onClick={() => { setTab('products'); setFieldErrors({}) }}>Товары</button>
    </div>
    {currentFormError && <p className="form-error" role="alert">{currentFormError}</p>}
    {successMessage && <p className="admin-success" role="status">{successMessage}</p>}
    {loading && <LoadingState label="Получаем данные для управления" />}
    {!loading && error && <ErrorState message={error} retry={() => void loadAdminData()} />}
    {!loading && !error && tab === 'categories' && <div className="admin-grid">
      <form className="admin-form" onSubmit={submitNewCategory}>
        <h2>Новая категория</h2>
        <label>Название<input name="name" required maxLength={50} disabled={pending !== null} /></label>
        <button className="primary-button" disabled={pending !== null}>{pending === 'category-create' ? 'Создаём…' : 'Создать категорию'}</button>
      </form>
      <div className="admin-list" aria-label="Существующие категории">
        <h2>Существующие категории</h2>
        {categories.length === 0 && <p className="admin-empty">Сервер ещё не вернул категорий.</p>}
        {categories.map((category) => <div className="admin-row" key={category.id}><span><strong>{category.name}</strong><small>id: {category.id}</small></span><div><button className="row-action" onClick={() => { setEditCategory(category); setFieldErrors({}) }} disabled={pending !== null}>Изменить</button><button className="row-action row-action--danger" onClick={() => deleteCategory(category)} disabled={pending !== null}>Удалить</button></div></div>)}
      </div>
      {editCategory && <form className="edit-form" onSubmit={submitCategoryUpdate}>
        <h2>Изменить категорию</h2>
        <label>Название<input name="name" defaultValue={editCategory.name} required maxLength={50} disabled={pending !== null} /></label>
        <div><button className="primary-button" disabled={pending !== null}>{pending?.startsWith('category-update') ? 'Сохраняем…' : 'Сохранить'}</button><button type="button" className="text-button" onClick={() => setEditCategory(null)} disabled={pending !== null}>Отмена</button></div>
      </form>}
    </div>}
    {!loading && !error && tab === 'products' && <div className="admin-grid">
      <form className="admin-form" onSubmit={submitNewProduct}>
        <h2>Новый товар</h2>
        <ProductFields categories={categories} disabled={pending !== null} errors={fieldErrors} />
        <button className="primary-button" disabled={pending !== null || categories.length === 0}>{pending === 'product-create' ? 'Создаём…' : 'Создать товар'}</button>
      </form>
      <div className="admin-list" aria-label="Существующие товары">
        <h2>Существующие товары</h2>
        {products.length === 0 && <p className="admin-empty">Сервер ещё не вернул товаров.</p>}
        {products.map((product) => <div className="admin-row admin-product-row" key={product.id}><span><strong>{product.name}</strong><small>{money.format(Number(product.price))} · категория id: {product.categoryId}</small></span><div><button className="row-action" onClick={() => { setEditProduct(product); setFieldErrors({}) }} disabled={pending !== null}>Изменить</button><button className="row-action row-action--danger" onClick={() => deleteProduct(product)} disabled={pending !== null}>Удалить</button></div></div>)}
      </div>
      {editProduct && <form className="edit-form" onSubmit={submitProductUpdate}>
        <h2>Изменить товар</h2>
        <ProductFields categories={categories} disabled={pending !== null} errors={fieldErrors} product={editProduct} />
        <div><button className="primary-button" disabled={pending !== null}>{pending?.startsWith('product-update') ? 'Сохраняем…' : 'Сохранить'}</button><button type="button" className="text-button" onClick={() => setEditProduct(null)} disabled={pending !== null}>Отмена</button></div>
      </form>}
    </div>}
  </section>
}

function ProductFields({ categories, disabled, errors, product }: { categories: Category[]; disabled: boolean; errors: FieldErrors; product?: Product }) {
  return <>
    <label>Название<input name="name" defaultValue={product?.name} required maxLength={50} disabled={disabled} aria-invalid={Boolean(errors.name)} /></label>
    {errors.name && <small className="field-error">{errors.name}</small>}
    <label>Цена, ₽<input name="price" type="number" min="0" step="0.01" defaultValue={product?.price} required disabled={disabled} aria-invalid={Boolean(errors.price)} /></label>
    {errors.price && <small className="field-error">{errors.price}</small>}
    <label>Категория<select name="categoryId" defaultValue={product?.categoryId ?? ''} required disabled={disabled || categories.length === 0} aria-invalid={Boolean(errors.categoryId)}><option value="" disabled>Выберите категорию</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
    {errors.categoryId && <small className="field-error">{errors.categoryId}</small>}
  </>
}

function LoadingState({ label }: { label: string }) { return <div className="state-card loading-state"><span className="spinner" />{label}…</div> }
function ErrorState({ message, retry }: { message: string; retry: () => void }) { return <div className="state-card error-state" role="alert"><strong>Не удалось получить данные</strong><span>{message}</span><button className="secondary-button" onClick={retry}>Повторить</button></div> }
function EmptyState({ title, text }: { title: string; text: string }) { return <div className="state-card empty-state"><div className="empty-mark" aria-hidden="true">□</div><h2>{title}</h2><p>{text}</p></div> }
