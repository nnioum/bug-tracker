import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../api/notifications.js'

const statusLabels = {
    New: 'Новый',
    Planned: 'Запланирован',
    InProgress: 'В работе',
    InReview: 'На проверке',
    Rework: 'На доработке',
    Closed: 'Закрыт',
}

function formatDate(value) {
    const [year, month, day] = value.split('-')
    return `${day}.${month}.${year}`
}

function getEventText(notification) {
    switch (notification.type) {
        case 'Assigned':
            return notification.ticketDeadline
                ? `Вам назначен тикет, дедлайн ${formatDate(notification.ticketDeadline)}`
                : 'Вам назначен тикет'
        case 'ReturnedToRework':
            return 'Тикет возвращён на доработку'
        case 'TicketCreated':
            return 'Создан новый тикет'
        case 'FixReady':
            return 'Исправление готово к проверке'
        default:
            return 'Новое событие по тикету'
    }
}

function pluralize(count, one, few, many) {
    const lastTwo = count % 100
    const last = count % 10
    if (lastTwo >= 11 && lastTwo <= 14) {
        return many
    }
    if (last === 1) {
        return one
    }
    if (last >= 2 && last <= 4) {
        return few
    }
    return many
}

function formatTime(value) {
    const hasZone = /Z$|[+-]\d\d:?\d\d$/.test(value)
    const date = new Date(hasZone ? value : `${value}Z`)
    const minutes = Math.floor((Date.now() - date.getTime()) / 60000)

    if (minutes < 1) {
        return 'Только что'
    }
    if (minutes < 60) {
        return `${minutes} ${pluralize(minutes, 'минуту', 'минуты', 'минут')} назад`
    }

    const hours = Math.floor(minutes / 60)
    if (hours < 24) {
        return `${hours} ${pluralize(hours, 'час', 'часа', 'часов')} назад`
    }

    const days = Math.floor(hours / 24)
    if (days === 1) {
        return 'Вчера'
    }
    return date.toLocaleDateString('ru-RU')
}

export default function NotificationsPage({ onUnreadChange }) {
    const navigate = useNavigate()
    const [notifications, setNotifications] = useState([])
    const [status, setStatus] = useState('loading')
    const [loadError, setLoadError] = useState('')
    const [actionError, setActionError] = useState('')
    const [reloadKey, setReloadKey] = useState(0)

    const unreadCount = notifications.filter((item) => !item.isRead).length

    useEffect(() => {
        let ignore = false

        getNotifications()
            .then((items) => {
                if (ignore) {
                    return
                }
                setNotifications(items)
                setStatus('ready')
            })
            .catch((error) => {
                if (ignore) {
                    return
                }
                setLoadError(error.message)
                setStatus('error')
            })

        return () => {
            ignore = true
        }
    }, [reloadKey])

    function retryLoad() {
        setStatus('loading')
        setReloadKey(reloadKey + 1)
    }

    async function openNotification(notification) {
        if (!notification.isRead) {
            try {
                await markNotificationRead(notification.id)
                onUnreadChange()
            } catch {
            }
        }
        navigate(`/tickets/${notification.ticketId}`)
    }

    function handleRowKeyDown(event, notification) {
        if (event.key === 'Enter') {
            openNotification(notification)
        }
    }

    async function readAll() {
        setActionError('')
        try {
            await markAllNotificationsRead()
            setNotifications(notifications.map((item) => ({ ...item, isRead: true })))
            onUnreadChange()
        } catch (error) {
            setActionError(error.message)
        }
    }

    return (
        <>
            <div className="page-header">
                <h1>Уведомления</h1>

                {status === 'ready' && notifications.length > 0 && (
                    <button type="button" className="row-button" disabled={unreadCount === 0} onClick={readAll}>
                        Прочитать все
                    </button>
                )}
            </div>

            {actionError && <p className="plan-error">{actionError}</p>}

            {status === 'loading' && (
                <div className="software-empty">
                    <p>Загрузка…</p>
                </div>
            )}

            {status === 'error' && (
                <div className="software-empty">
                    <p>Не удалось загрузить уведомления</p>
                    <p>{loadError}</p>
                    <button type="button" className="plan-button" onClick={retryLoad}>
                        Повторить
                    </button>
                </div>
            )}

            {status === 'ready' && notifications.length === 0 && (
                <div className="software-empty">
                    <p>Уведомлений пока нет</p>
                    <p>Здесь появятся события по вашим тикетам</p>
                </div>
            )}

            {status === 'ready' && notifications.length > 0 && (
                <div className="software-table-container">
                    <table className="software-table notifications-table">
                        <thead>
                            <tr>
                                <th scope="col">ID</th>
                                <th scope="col">Событие</th>
                                <th scope="col">Тикет</th>
                                <th scope="col">Статус</th>
                                <th scope="col">Время</th>
                            </tr>
                        </thead>
                        <tbody>
                            {notifications.map((item) => (
                                <tr
                                    key={item.id}
                                    className={item.isRead ? 'notification-row' : 'notification-row notification-unread'}
                                    tabIndex={0}
                                    onClick={() => openNotification(item)}
                                    onKeyDown={(event) => handleRowKeyDown(event, item)}
                                >
                                    <td>BUG-{String(item.ticketId).padStart(2, '0')}</td>
                                    <td>{getEventText(item)}</td>
                                    <td>{item.ticketTitle}</td>
                                    <td>
                                        <span className="ticket-status">{statusLabels[item.ticketStatus]}</span>
                                    </td>
                                    <td>{formatTime(item.createdAt)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    )
}