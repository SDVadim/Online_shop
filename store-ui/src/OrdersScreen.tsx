import type { Order, Profile } from './types'

type OrdersScreenProps = {
  profile: Profile | null
  orders: Order[]
  selectedOrder: Order | null
  loading: boolean
  detailsLoading: boolean
  error: string | null
  onRetry: () => void
  onOpenOrder: (orderId: number) => void
  onCatalog: () => void
}

const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 2 })
const statusText: Record<Order['status'], string> = {
  CREATED: 'Создан',
  IN_PROCESS: 'В обработке',
  FINISHED: 'Завершён',
}

const formatDate = (value: string) => new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeStyle: 'short',
}).format(new Date(value))

export function OrdersScreen({
  profile, orders, selectedOrder, loading, detailsLoading, error, onRetry, onOpenOrder, onCatalog,
}: OrdersScreenProps) {
  if (!profile) {
    return <section className="narrow-screen"><EmptyState title="Заказы привязаны к аккаунту" text="Войдите, чтобы увидеть свои заказы и оформить новый." action="В каталог" onAction={onCatalog} /></section>
  }

  return <section className="orders-screen">
    <div className="screen-heading">
      <div><p className="section-kicker">Заказы</p><h1>История покупок</h1></div>
      <button className="text-button" onClick={onRetry} disabled={loading}>Обновить</button>
    </div>
    {loading && <LoadingState label="Получаем заказы" />}
    {!loading && error && <ErrorState message={error} retry={onRetry} />}
    {!loading && !error && orders.length === 0 && <EmptyState title="Заказов пока нет" text="Оформите товары из корзины — здесь появится подтверждённый сервером заказ." action="Открыть каталог" onAction={onCatalog} />}
    {!loading && !error && orders.length > 0 && <div className="orders-layout">
      <div className="orders-list" aria-label="Список заказов">
        {orders.map((order) => <button
          key={order.id}
          className={selectedOrder?.id === order.id ? 'order-list-item is-selected' : 'order-list-item'}
          onClick={() => onOpenOrder(order.id)}
          disabled={detailsLoading}
        >
          <span className="order-list-top"><strong>Заказ №{order.id}</strong><OrderStatus status={order.status} /></span>
          <span>{formatDate(order.time)}</span>
          <b>{money.format(Number(order.totalPrice))}</b>
        </button>)}
      </div>
      <div className="order-detail" aria-live="polite">
        {detailsLoading && <LoadingState label="Открываем заказ" />}
        {!detailsLoading && !selectedOrder && <EmptyState title="Выберите заказ" text="Нажмите на запись слева, чтобы посмотреть подтверждённый состав заказа." />}
        {!detailsLoading && selectedOrder && <>
          <div className="order-detail-heading"><div><p>Заказ №{selectedOrder.id}</p><time dateTime={selectedOrder.time}>{formatDate(selectedOrder.time)}</time></div><OrderStatus status={selectedOrder.status} /></div>
          <div className="order-items">
            {selectedOrder.orderItems.length === 0 && <p className="order-empty-items">В этом заказе нет позиций.</p>}
            {selectedOrder.orderItems.map((item, index) => <div className="order-item" key={`${item.productId ?? 'deleted'}-${index}`}>
              <div><strong>{item.productName}</strong>{item.productId === null && <span>Товар удалён из каталога</span>}</div>
              <span>{money.format(Number(item.price))} × {item.quantity}</span>
            </div>)}
          </div>
          <div className="order-total"><span>Итого по данным сервера</span><strong>{money.format(Number(selectedOrder.totalPrice))}</strong></div>
        </>}
      </div>
    </div>}
  </section>
}

function OrderStatus({ status }: { status: Order['status'] }) {
  return <span className={`order-status order-status--${status.toLowerCase()}`}>{statusText[status]}</span>
}

function LoadingState({ label }: { label: string }) { return <div className="state-card loading-state"><span className="spinner" />{label}…</div> }
function ErrorState({ message, retry }: { message: string; retry: () => void }) { return <div className="state-card error-state" role="alert"><strong>Не удалось получить данные</strong><span>{message}</span><button className="secondary-button" onClick={retry}>Повторить</button></div> }
function EmptyState({ title, text, action, onAction }: { title: string; text: string; action?: string; onAction?: () => void }) { return <div className="state-card empty-state"><div className="empty-mark" aria-hidden="true">□</div><h2>{title}</h2><p>{text}</p>{action && onAction && <button className="primary-button" onClick={onAction}>{action}</button>}</div> }
