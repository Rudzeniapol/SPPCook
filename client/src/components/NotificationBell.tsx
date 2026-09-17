import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../context/useNotifications';
import { plural } from './Common';

/** «5 минут назад» — короткая относительная дата для ленты уведомлений. */
function relativeTime(iso: string): string {
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'только что';

  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} ${plural(minutes, 'минуту', 'минуты', 'минут')} назад`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${plural(hours, 'час', 'часа', 'часов')} назад`;

  return new Date(iso).toLocaleDateString('ru-RU');
}

export function NotificationBell() {
  const { items, unreadCount, connected, markRead, markAllRead, remove } = useNotifications();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Закрытие по клику вне панели и по Escape.
  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="bell" ref={containerRef}>
      <button
        type="button"
        className="bell__button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={
          unreadCount > 0
            ? `Уведомления: ${unreadCount} непрочитанных`
            : 'Уведомления'
        }
        title={connected ? 'Уведомления (онлайн)' : 'Уведомления (нет связи)'}
      >
        <span aria-hidden="true">🔔</span>
        {unreadCount > 0 && (
          <span className="bell__badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
        )}
        <span
          className={connected ? 'bell__status bell__status--on' : 'bell__status'}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="bell__panel" role="dialog" aria-label="Уведомления">
          <div className="bell__head">
            <strong>Уведомления</strong>
            {unreadCount > 0 && (
              <button type="button" className="link-button" onClick={() => void markAllRead()}>
                Прочитать все
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <p className="bell__empty muted">
              Пока пусто. Здесь появятся отзывы на ваши рецепты и добавления в избранное.
            </p>
          ) : (
            <ul className="bell__list">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={item.isRead ? 'bell__item' : 'bell__item bell__item--unread'}
                >
                  <div className="bell__item-body">
                    {item.recipeId ? (
                      <Link
                        to={`/recipes/${item.recipeId}`}
                        onClick={() => {
                          if (!item.isRead) void markRead(item.id);
                          setOpen(false);
                        }}
                      >
                        {item.title}
                      </Link>
                    ) : (
                      <strong>{item.title}</strong>
                    )}
                    <p>{item.body}</p>
                    <span className="muted">{relativeTime(item.createdAt)}</span>
                  </div>

                  <button
                    type="button"
                    className="bell__remove"
                    onClick={() => void remove(item.id)}
                    aria-label="Удалить уведомление"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!connected && (
            <p className="bell__offline muted">Соединение потеряно, переподключаемся…</p>
          )}
        </div>
      )}
    </div>
  );
}
