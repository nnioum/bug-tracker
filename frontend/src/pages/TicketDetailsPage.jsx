import { Link, useParams } from 'react-router'
import { useRef, useState } from 'react'
import { useAuth } from '../auth/useAuth.js'

const DEMO_TICKET_STORAGE_KEY = 'bugtracker-demo-ticket-12'
const demoDeveloperName = 'Иванов И.'

const demoTicket = {
    id: 12,
    title: 'Не работает кнопка «Подтвердить заказ»',
    description:
        'При нажатии на кнопку «Подтвердить заказ» ничего не происходит, заказ не создаётся. Ожидалось: переход на страницу успешного оформления.',
    steps: [
        'Добавить товар в корзину',
        'Перейти к оформлению заказа',
        'Заполнить адрес доставки',
        'Нажать «Подтвердить заказ»',
    ],
    status: 'New',
    software: 'Интернет-магазин',
    priority: 'Высокий',
    author: 'Тестировщик А.',
    attachments: ['screenshot.png', 'console.log'],
    deadline: '',
    assigneeName: '',
    planningRationale: '',
}

const statusLabels = {
    New: 'Новый',
    Planned: 'Запланирован',
    InProgress: 'В работе',
    Rework: 'На доработке',
    InReview: 'На проверке',
    Closed: 'Закрыт',
}

function loadDemoTicket() {
    try {
        const savedTicket = sessionStorage.getItem(DEMO_TICKET_STORAGE_KEY)
        return savedTicket ? { ...demoTicket, ...JSON.parse(savedTicket) } : demoTicket
    } catch {
        return demoTicket
    }
}

export default function TicketDetailsPage() {
    const { ticketId } = useParams()
    const { user } = useAuth()
    const [ticket, setTicket] = useState(loadDemoTicket)
    const [planErrors, setPlanErrors] = useState({})
    const planDialogRef = useRef(null)
    const planFormRef = useRef(null)
    const [fixError, setFixError] = useState('')
    const fixDialogRef = useRef(null)
    const reviewDialogRef = useRef(null)
    const [reviewError, setReviewError] = useState('')

    if (ticketId !== String(demoTicket.id)) {
        return (
            <>
                <h1>Тикет не найден</h1>
                <p><Link to="/tickets">К тикетам</Link></p>
            </>
        )
    }

    const canPlan = user?.role === 'TeamLead' && ticket.status === 'New'
    const canStart = user?.role === 'Developer' && user.name === ticket.assigneeName && ['Planned', 'Rework'].includes(ticket.status)
    const canFix = user?.role === 'Developer' && user.name === ticket.assigneeName && ticket.status === 'InProgress'
    const canReview = user?.role === 'Tester' && ticket.status === 'InReview'

    const formattedDeadline = ticket.deadline ? ticket.deadline.split('-').reverse().join('.') : '—'

    const details = [
        ['ПО', ticket.software],
        ['Приоритет', ticket.priority],
        ['Автор', ticket.author],
        ['Дедлайн', formattedDeadline],
        ['Ответственный', ticket.assigneeName || '—'],
        ['Релиз исправления', ticket.fixRelease || '-'],
        ['Коммиты / MR', ticket.commits?.join(', ') || '-'],
    ]

    if (ticket.status === 'Rework' && ticket.reviewResult) {
        details.push(['Причина возврата', ticket.reviewResult])
    }

    function saveDemoTicket(nextTicket) {
        setTicket(nextTicket)

        try {
            sessionStorage.setItem(DEMO_TICKET_STORAGE_KEY, JSON.stringify(nextTicket))
        } catch {
            return
        }
    }


    function openPlanDialog() {
        setPlanErrors({})
        planFormRef.current.reset()
        planDialogRef.current.showModal()
    }

    function closePlanDialog() {
        planDialogRef.current.close()
    }

    function handlePlanSubmit(event) {
        event.preventDefault()

        const fields = new FormData(event.currentTarget)
        const deadline = fields.get('deadline')
        const assigneeName = fields.get('assignee')
        const planningRationale = fields.get('planningRationale').trim()
        const today = new Date().toISOString().slice(0, 10)
        const errors = {}

        if (!deadline) {
            errors.deadline = 'Укажите дедлайн'
        } else if (deadline < today) {
            errors.deadline = 'Дедлайн не может быть раньше сегодняшней даты'
        }

        if (!assigneeName) {
            errors.assignee = 'Выберите ответственного'
        }

        if (!planningRationale) {
            errors.planningRationale = 'Укажите основание планирования'
        }

        setPlanErrors(errors)

        if (Object.keys(errors).length > 0) {
            return
        }

        closePlanDialog()

        saveDemoTicket({
            ...ticket,
            deadline,
            assigneeName,
            planningRationale,
            status: 'Planned',
        })
    }

    function handleStartTicket() {
        if (canStart) {
            saveDemoTicket({ ...ticket, status: 'InProgress' })
        }
    }

    function handleFixSubmit(event) {
        event.preventDefault()
        if (!canFix) return

        const fields = new FormData(event.currentTarget)
        const fixRelease = fields.get('fixRelease').trim()
        const commits = fields.get('commits').split(/\r?\n/).map((commit) => commit.trim()).filter(Boolean)
        const fixComment = fields.get('fixComment').trim()

        if (!/^\d+(\.\d+)*$/.test(fixRelease)) {
            setFixError('Укажи версию в формате 1.4.1')
            return
        }

        if (commits.length === 0 || commits.some((commit) => !/^(!\d+|[0-9a-fA-F]{7,40}|https?:\/\/\S+)$/.test(commit))) {
            setFixError('Укажи хотя бы одну ссылку на PR или хеш коммита')
            return
        }

        saveDemoTicket({ ...ticket, fixRelease, commits, fixComment, status: 'InReview' })
        event.currentTarget.reset()
        setFixError('')
        fixDialogRef.current.close()
    }

    function openReviewDialog() {
        if (!canReview) return

        setReviewError('')
        reviewDialogRef.current.querySelector('form').reset()
        reviewDialogRef.current.showModal()
    }

    function handleReturnTicket(event) {
        event.preventDefault()
        if (!canReview) return

        const fields = new FormData(event.currentTarget)
        const reviewResult = fields.get('reviewResult').trim()

        if (!reviewResult) {
            setReviewError('Укажи причину возврата')
            return
        }

        reviewDialogRef.current.close()
        saveDemoTicket({ ...ticket, reviewResult, status: 'Rework' })
    }

    function handleCloseTicket() {
        if (!canReview) return

        saveDemoTicket({ ...ticket, reviewResult: '', status: 'Closed' })
    }

    return (
        <article className="ticket-card">
            <header className="ticket-card-header">
                <h1>Тикет BUG-{ticket.id}</h1>

                <div className="ticket-card-actions">
                    <button type="button" disabled>Редактировать</button>
                    <button type="button" className="ticket-delete" disabled>Удалить</button>
                </div>
            </header>

            <div className="ticket-card-layout">
                <div>
                    <div className="ticket-card-heading">
                        <h2>{ticket.title}</h2>
                        <span className="ticket-status">{statusLabels[ticket.status]}</span>
                    </div>

                    <section className="ticket-section">
                        <h3>Описание</h3>
                        <p>{ticket.description}</p>
                    </section>

                    <section className="ticket-section">
                        <h3>Шаги воспроизведения</h3>
                        <ol>
                            {ticket.steps.map((step) => <li key={step}>{step}</li>)}
                        </ol>
                    </section>

                    <section className="ticket-section">
                        <h3>Вложения</h3>
                        <ul className="ticket-attachments">
                            {ticket.attachments.map((name) => (
                                <li key={name}>
                                    <div className="ticket-attachment-preview" aria-hidden="true" />
                                    <span>{name}</span>
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>

                <aside className="ticket-summary">
                    <dl className="ticket-details">
                        {details.map(([label, value]) => (
                            <div key={label}>
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                            </div>
                        ))}
                    </dl>

                    {canPlan && (
                        <div className="ticket-summary-actions">
                            <button type="button" className="plan-button" onClick={openPlanDialog}>
                                Запланировать исправление
                            </button>
                        </div>
                    )}

                    {canStart && (
                        <div className="ticket-summary-actions">
                            <button type="button" className="plan-button" onClick={handleStartTicket}>
                                Взять в работу
                            </button>
                        </div>
                    )}

                    {canFix && (
                        <div className="ticket-summary-actions">
                            <button type="button" className="plan-button" onClick={() => {
                                setFixError('')
                                fixDialogRef.current.showModal()
                            }}>
                                Зафиксировать исправление
                            </button>
                        </div>
                    )}

                    {canReview && (
                        <>
                            <div className="ticket-summary-actions">
                                <button type="button" className="plan-button" onClick={handleCloseTicket}>
                                    Закрыть тикет
                                </button>
                            </div>
                            <div className="ticket-summary-actions">
                                <button type="button" className="plan-button" onClick={openReviewDialog}>
                                    Вернуть на доработку
                                </button>
                            </div>
                        </>
                    )}
                </aside>
            </div>

            <dialog ref={planDialogRef} className="plan-dialog" aria-labelledby="plan-dialog-title">
                <form ref={planFormRef} onSubmit={handlePlanSubmit} noValidate>
                    <h2 id="plan-dialog-title">Запланировать исправление</h2>

                    <div className="plan-field">
                        <label htmlFor="plan-deadline">Дедлайн</label>
                        <input
                            id="plan-deadline"
                            name="deadline"
                            type="date"
                            required
                            aria-invalid={Boolean(planErrors.deadline)}
                            aria-describedby={planErrors.deadline ? 'plan-deadline-error' : undefined}
                        />
                        {planErrors.deadline && (
                            <p id="plan-deadline-error" className="plan-error">
                                {planErrors.deadline}
                            </p>
                        )}
                    </div>

                    <div className="plan-field">
                        <label htmlFor="plan-assignee">Ответственный</label>
                        <select
                            id="plan-assignee"
                            name="assignee"
                            defaultValue=""
                            required
                            aria-invalid={Boolean(planErrors.assignee)}
                            aria-describedby={planErrors.assignee ? 'plan-assignee-error' : undefined}
                        >
                            <option value="" disabled>Выберите разработчика</option>
                            <option value={demoDeveloperName}>{demoDeveloperName}</option>
                        </select>
                        {planErrors.assignee && (
                            <p id="plan-assignee-error" className="plan-error">
                                {planErrors.assignee}
                            </p>
                        )}
                    </div>

                    <div className="plan-field">
                        <label htmlFor="plan-rationale">Основание / комментарий</label>
                        <textarea
                            id="plan-rationale"
                            name="planningRationale"
                            placeholder="Почему и в каком порядке исправлять"
                            rows={3}
                            maxLength={2000}
                            required
                            aria-invalid={Boolean(planErrors.planningRationale)}
                            aria-describedby={planErrors.planningRationale ? 'plan-rationale-error' : undefined}
                        />
                        {planErrors.planningRationale && (
                            <p id="plan-rationale-error" className="plan-error">
                                {planErrors.planningRationale}
                            </p>
                        )}
                    </div>

                    <div className="plan-dialog-actions">
                        <button type="button" className="plan-button" onClick={() => planDialogRef.current.close()}>
                            Отмена
                        </button>
                        <button type="submit" className="plan-button plan-button-primary">
                            Сохранить
                        </button>
                    </div>
                </form>
            </dialog>

            <dialog ref={fixDialogRef} className="plan-dialog" aria-labelledby="fix-dialog-title">
                <form onSubmit={handleFixSubmit} noValidate>
                    <h2 id="fix-dialog-title">Зафиксировать исправление</h2>

                    <label className="plan-field">
                        Релиз исправления
                        <input name="fixRelease" type="text" placeholder="1.4.1" maxLength={50} required />
                    </label>

                    <label className="plan-field">
                        Коммиты / MR (по одному на строку)
                        <textarea name="commits" placeholder="Ссылка на PR или хеш коммита" rows={3} required />
                    </label>

                    <label className="plan-field">
                        Комментарий (необязательно)
                        <textarea name="fixComment" rows={3} maxLength={2000} />
                    </label>

                    {fixError && <p className="plan-error" role="alert">{fixError}</p>}

                    <div className="plan-dialog-actions">
                        <button type="button" className="plan-button" onClick={() => fixDialogRef.current.close()}>
                            Отмена
                        </button>

                        <button type="submit" className="plan-button plan-button-primary">
                            Сохранить
                        </button>
                    </div>
                </form>
            </dialog>

            <dialog ref={reviewDialogRef} className="plan-dialog" aria-labelledby="review-dialog-title">
                <form onSubmit={handleReturnTicket} noValidate>
                    <h2 id="review-dialog-title">Вернуть на доработку</h2>

                    <label className="plan-field">
                        Причина возврата
                        <textarea
                            name="reviewResult"
                            rows={3}
                            maxLength={2000}
                            required
                            aria-invalid={Boolean(reviewError)}
                            aria-describedby={reviewError ? 'review-error' : undefined}
                        />
                    </label>

                    {reviewError && <p id="review-error" className="plan-error" role="alert">{reviewError}</p>}

                    <div className="plan-dialog-actions">
                        <button type="button" className="plan-button" onClick={() => reviewDialogRef.current.close()}>
                            Отмена
                        </button>
                        <button type="submit" className="plan-button plan-button-primary">
                            Вернуть на доработку
                        </button>
                    </div>
                </form>
            </dialog>
        </article>
    )
}