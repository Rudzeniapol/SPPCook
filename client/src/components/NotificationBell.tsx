import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useNotifications } from '../context/useNotifications';
import { plural } from './Common';
import { Icon } from './Icon';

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
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [openPath, setOpenPath] = useState(pathname);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  if (openPath !== pathname) {
    setOpenPath(pathname);
    setOpen(false);
  }

  function close(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) buttonRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;

    const firstLink = containerRef.current?.querySelector<HTMLElement>('.bell__item a');
    (firstLink ?? headingRef.current)?.focus();

    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    }

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="bell" ref={containerRef}>
      <button
        ref={buttonRef}
        type="button"
        className="ibtn"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unreadCount > 0 ? `Уведомления: ${unreadCount} непрочитанных` : 'Уведомления'}
        title={connected ? 'Уведомления (онлайн)' : 'Уведомления (нет связи)'}
      >
        <Icon name="bell" size={20} />
        {unreadCount > 0 && <span className="badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>

      {open && (
        <>
          <div className="bell__overlay" aria-hidden="true" onClick={() => close(false)} />
          <div className="bell__panel" role="dialog" aria-label="Уведомления">
            <div className="bell__head">
              <h2 className="bell__heading" ref={headingRef} tabIndex={-1}>
                Уведомления
              </h2>
              {unreadCount > 0 && (
                <button type="button" className="btn btn--text" onClick={() => void markAllRead()}>
                  Прочитать все
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <div className="bell__empty">
                <Icon name="bell" size={32} className="bell__empty-icon" />
                <p>Пока пусто. Здесь появятся отзывы на ваши рецепты и добавления в избранное.</p>
              </div>
            ) : (
              <ul className="bell__list">
                {items.map((item) => (
                  <li key={item.id} className="bell__item">
                    <span
                      className={item.isRead ? 'bell__dot' : 'bell__dot bell__dot--on'}
                      aria-hidden="true"
                    />
                    <div className="bell__body">
                      <div className={item.isRead ? 'bell__title' : 'bell__title bell__title--new'}>
                        {item.recipeId ? (
                          <Link
                            to={`/recipes/${item.recipeId}`}
                            onClick={() => {
                              if (!item.isRead) void markRead(item.id);
                              close(true);
                            }}
                          >
                            {item.title}
                          </Link>
                        ) : (
                          <span>{item.title}</span>
                        )}
                        {!item.isRead && <span className="sr"> новое</span>}
                      </div>
                      <p className="bell__text">{item.body}</p>
                      <span className="bell__time">{relativeTime(item.createdAt)}</span>
                    </div>
                    <button
                      type="button"
                      className="ibtn"
                      onClick={() => {
                        void remove(item.id);
                        headingRef.current?.focus();
                      }}
                      aria-label="Удалить уведомление"
                    >
                      <Icon name="x" size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {!connected && (
              <p className="bell__offline">
                <Icon name="alert" size={14} />
                Соединение потеряно, переподключаемся…
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
