import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { API_URL } from '../api/config.js'

const statusLabels = {
    New: 'Новый',
    Planned: 'Запланирован',
    InProgress: 'В работе',
    InReview: 'На проверке',
    Rework: 'На доработке',
    Closed: 'Закрыт',
}

const priorityLabels = {
    High: 'Высокий',
    Medium: 'Средний',
    Low: 'Низкий',
}

export default function TicketsPage() {
    const [tickets, setTickets] = useState(null)
    const [error, setError] = useState('')

    useEffect(() => {
        const controller = new AbortController()

        async function loadTickets() {
            try {
                const response = await fetch(`${API_URL}/api/tickets`, {
                    signal: controller.signal,
                })

                if (!response.ok) {
                    throw new Error('Не удалось загрузить список тикетов')
                }

                const data = await response.json()

                if (!Array.isArray(data)) {
                    throw new Error('Ожидался список тикетов')
                }

                if (!controller.signal.aborted) {
                    setTickets(data)
                }
            } catch {
                if (!controller.signal.aborted) {
                    setError('Не удалось загрузить список тикетов.')
                }
            }
        }

        loadTickets()
        return () => controller.abort()
    }, [])

    return (
        <>
            <h1>Тикеты</h1>
            <p><Link to="/tickets/12">Открыть демо-тикет BUG-12</Link></p>

            {error && <p role="alert">{error}</p>}
            {!error && tickets === null && <p role="status">Загрузка тикетов…</p>}
            {tickets?.length === 0 && <p>В базе пока нет тикетов.</p>}

            {tickets?.length > 0 && (
                <div className="software-table-container">
                    <table className="software-table">
                        <thead>
                        <tr>
                            <th scope="col">Номер</th>
                            <th scope="col">Название</th>
                            <th scope="col">ПО</th>
                            <th scope="col">Приоритет</th>
                            <th scope="col">Статус</th>
                            <th scope="col">Ответственный</th>
                        </tr>
                        </thead>
                        <tbody>
                        {tickets.map((ticket) => (
                            <tr key={ticket.id}>
                                <td>BUG-{ticket.id}</td>
                                <td>{ticket.title}</td>
                                <td>{ticket.softwareName || '—'}</td>
                                <td>{priorityLabels[ticket.priority] ?? ticket.priority}</td>
                                <td>{statusLabels[ticket.status] ?? ticket.status}</td>
                                <td>{ticket.assigneeName || '—'}</td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    )
}