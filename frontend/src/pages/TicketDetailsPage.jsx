import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
    closeTicket,
    deleteTicket,
    downloadAttachment,
    fixTicket,
    getTicket,
    planTicket,
    returnTicket,
    startTicket,
} from '../api/tickets.js'
import { getMembers } from '../api/software.js'
import { useAuth } from '../auth/useAuth.js'

const statusLabels = {
    New: 'Новый',
    Planned: 'Запланирован',
    InProgress: 'В работе',
    Rework: 'На доработке',
    InReview: 'На проверке',
    Closed: 'Закрыт',
}

const priorityLabels = {
    High: 'Высокий',
    Medium: 'Средний',
    Low: 'Низкий',
}

export default function TicketDetailsPage() {
    const { ticketId } = useParams()

    return <TicketDetails key={ticketId} ticketId={ticketId} />
}

function TicketDetails({ ticketId }) {
    const { user } = useAuth()
    const navigate = useNavigate()

    const [ticket, setTicket] = useState(null)
    const [status, setStatus] = useState('loading')
    const [loadError, setLoadError] = useState('')
    const [reloadKey, setReloadKey] = useState(0)

    const [developers, setDevelopers] = useState([])
    const [isBusy, setIsBusy] = useState(false)
    const [actionError, setActionError] = useState('')

    const [planErrors, setPlanErrors] = useState({})
    const [planError, setPlanError] = useState('')
    const planDialogRef = useRef(null)
    const planFormRef = useRef(null)
    const [fixError, setFixError] = useState('')
    const [fixErrors, setFixErrors] = useState({})
    const fixDialogRef = useRef(null)
    const reviewDialogRef = useRef(null)
    const [reviewError, setReviewError] = useState('')
    const deleteDialogRef = useRef(null)
    const [deleteError, setDeleteError] = useState('')

    useEffect(() => {
        let ignore = false

        getTicket(ticketId)
            .then((data) => {
                if (ignore) {
                    return
                }
                setTicket(data)
                setStatus('ready')
            })
            .catch((error) => {
                if (ignore) {
                    return
                }
                if (error.status === 404 || error.status === 400) {
                    setStatus('notfound')
                } else {
                    setLoadError(error.message)
                    setStatus('error')
                }
            })

        return () => {
            ignore = true
        }
    }, [ticketId, reloadKey])

    function retryLoad() {
        setStatus('loading')
        setReloadKey(reloadKey + 1)
    }

    if (status === 'loading') {
        return (
            <div className="software-empty">
                <p>Загрузка…</p>
            </div>
        )
    }

    if (status === 'notfound') {
        return (
            <>
                <h1>Тикет не найден</h1>
                <p><Link to="/tickets">К тикетам</Link></p>
            </>
        )
    }

    if (status === 'error') {
        return (
            <div className="software-empty">
                <p>Не удалось загрузить тикет</p>
                <p>{loadError}</p>
                <button type="button" className="plan-button" onClick={retryLoad}>
                    Повторить
                </button>
            </div>
        )
    }

    const isAssignee = user?.role === 'Developer' && user.id === ticket.assigneeId
    const canPlan = user?.role === 'TeamLead' && ticket.status === 'New'
    const canStart = isAssignee && ['Planned', 'Rework'].includes(ticket.status)
    const canFix = isAssignee && ticket.status === 'InProgress'
    const canReview = user?.role === 'Tester' && ticket.status === 'InReview'
    const canEdit = user?.id === ticket.createdById && ticket.status === 'New'
    const canDelete = user?.role === 'Tester' && ticket.status === 'New'

    const formattedDeadline = ticket.deadline ? ticket.deadline.split('-').reverse().join('.') : '—'

    const steps = (ticket.stepsToReproduce || '')
        .split(/\r?\n/)
        .map((line) => line.trim().replace(/^\d+[.)]\s*/, ''))
        .filter(Boolean)

    const details = [
        ['ПО', ticket.softwareName || '—'],
        ['Приоритет', priorityLabels[ticket.priority] ?? ticket.priority],
        ['Автор', ticket.createdByName || '—'],
        ['Дедлайн', formattedDeadline],
        ['Ответственный', ticket.assigneeName || '—'],
        ['Релиз исправления', ticket.fixRelease || '-'],
        ['Коммиты / MR', ticket.fixCommits?.join(', ') || '-'],
    ]

    if (ticket.status === 'Rework' && ticket.reviewResult) {
        details.push(['Причина возврата', ticket.reviewResult])
    }

    async function refreshTicket() {
        const data = await getTicket(ticketId)
        setTicket(data)
    }

    async function runAction(action, onError) {
        setIsBusy(true)
        onError('')

        try {
            await action()
            await refreshTicket()
            return true
        } catch (error) {
            onError(error.message)
            return false
        } finally {
            setIsBusy(false)
        }
    }

    function openPlanDialog() {
        setPlanErrors({})
        setPlanError('')
        planFormRef.current.reset()
        planDialogRef.current.showModal()

        getMembers(ticket.softwareId)
            .then((members) => {
                setDevelopers(
                    members
                        .filter((member) => member.role === 'Developer')
                        .map((member) => ({ id: member.userId, name: member.name })),
                )
            })
            .catch((error) => setPlanError(error.message))
    }

    async function handlePlanSubmit(event) {
        event.preventDefault()

        const fields = new FormData(event.currentTarget)
        const deadline = fields.get('deadline')
        const assigneeId = fields.get('assignee')
        const planningRationale = fields.get('planningRationale').trim()
        const today = new Date().toISOString().slice(0, 10)
        const errors = {}

        if (!deadline) {
            errors.deadline = 'Укажите дедлайн'
        } else if (deadline < today) {
            errors.deadline = 'Дедлайн не может быть раньше сегодняшней даты'
        }

        if (!assigneeId) {
            errors.assignee = 'Выберите ответственного'
        }

        if (!planningRationale) {
            errors.planningRationale = 'Укажите основание планирования'
        }

        setPlanErrors(errors)

        if (Object.keys(errors).length > 0) {
            return
        }

        const done = await runAction(
            () => planTicket(ticket.id, { assigneeId: Number(assigneeId), deadline, planningRationale }),
            setPlanError,
        )

        if (done) {
            planDialogRef.current.close()
        }
    }

    function handleStartTicket() {
        runAction(() => startTicket(ticket.id), setActionError)
    }

    async function handleFixSubmit(event) {
        event.preventDefault()

        const fields = new FormData(event.currentTarget)
        const fixRelease = fields.get('fixRelease').trim()
        const commits = fields.get('commits').split(/\r?\n/).map((commit) => commit.trim()).filter(Boolean)
        const fixComment = fields.get('fixComment').trim()

        const errors = {}

        if (!fixRelease) {
            errors.fixRelease = 'Укажите релиз, в котором исправлено'
        } else if (!/^\d+(\.\d+)*$/.test(fixRelease)) {
            errors.fixRelease = 'Укажите релиз в формате 1.4.1'
        }

        if (commits.length === 0) {
            errors.commits = 'Укажите хотя бы одну ссылку на коммит или MR'
        } else if (commits.some((commit) => !/^(!\d+|[0-9a-fA-F]{7,40}|https?:\/\/\S+)$/.test(commit))) {
            errors.commits = 'Укажите корректные ссылки на коммиты или MR, по одной в строке'
        }

        setFixErrors(errors)
        setFixError('')

        if (Object.keys(errors).length > 0) {
            return
        }

        const form = event.currentTarget
        const done = await runAction(
            () => fixTicket(ticket.id, { fixRelease, commits, fixComment: fixComment || null }),
            setFixError,
        )

        if (done) {
            form.reset()
            fixDialogRef.current.close()
        }
    }

    function openReviewDialog() {
        setReviewError('')
        reviewDialogRef.current.querySelector('form').reset()
        reviewDialogRef.current.showModal()
    }

    async function handleReview(isReturn) {
        const reviewResult = reviewDialogRef.current.querySelector('textarea').value.trim()

        if (isReturn && !reviewResult) {
            setReviewError('Опишите результат проверки: он обязателен при возврате на доработку')
            return
        }

        const done = await runAction(
            () => (isReturn ? returnTicket(ticket.id, reviewResult) : closeTicket(ticket.id, reviewResult)),
            setReviewError,
        )

        if (done) {
            reviewDialogRef.current.close()
        }
    }

    function openDeleteDialog() {
        setDeleteError('')
        deleteDialogRef.current.showModal()
    }

    async function handleDeleteTicket() {
        setIsBusy(true)
        setDeleteError('')

        try {
            await deleteTicket(ticket.id)
            navigate('/tickets')
        } catch (error) {
            setDeleteError(error.message)
            setIsBusy(false)
        }
    }

    async function handleDownload(attachment) {
        setActionError('')

        try {
            await downloadAttachment(attachment)
        } catch (error) {
            setActionError(error.message)
        }
    }

    return (
        <article className="ticket-card">
            <header className="ticket-card-header">
                <h1>Тикет BUG-{String(ticket.id).padStart(2, '0')}</h1>

                <div className="ticket-card-actions">
                    {canEdit && (
                        <button type="button" onClick={() => navigate(`/tickets/${ticket.id}/edit`)}>Редактировать</button>
                    )}
                    {canDelete && (
                        <button type="button" className="ticket-delete" onClick={openDeleteDialog}>Удалить</button>
                    )}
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
                        {steps.length > 0 ? (
                            <ol>
                                {steps.map((step, index) => <li key={index}>{step}</li>)}
                            </ol>
                        ) : (
                            <p>—</p>
                        )}
                    </section>

                    <section className="ticket-section">
                        <h3>Вложения</h3>
                        {ticket.attachments.length > 0 ? (
                            <ul className="ticket-attachments">
                                {ticket.attachments.map((attachment) => (
                                    <li key={attachment.id}>
                                        <button
                                            type="button"
                                            className="ticket-attachment-button"
                                            onClick={() => handleDownload(attachment)}
                                        >
                                            <div className="ticket-attachment-preview" aria-hidden="true" />
                                            <span>{attachment.fileName}</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p>Вложений нет</p>
                        )}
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
                            <button type="button" className="plan-button" onClick={handleStartTicket} disabled={isBusy}>
                                Взять в работу
                            </button>
                        </div>
                    )}

                    {canFix && (
                        <div className="ticket-summary-actions">
                            <button type="button" className="plan-button" onClick={() => {
                                setFixError('')
                                setFixErrors({})
                                fixDialogRef.current.querySelector('form').reset()
                                fixDialogRef.current.showModal()
                            }}>
                                Зафиксировать исправление
                            </button>
                        </div>
                    )}

                    {canReview && (
                        <div className="ticket-summary-actions">
                            <button type="button" className="plan-button" onClick={openReviewDialog}>
                                Проверить исправление
                            </button>
                        </div>
                    )}

                    {actionError && <p className="plan-error" role="alert">{actionError}</p>}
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
                            {developers.map((developer) => (
                                <option key={developer.id} value={developer.id}>{developer.name}</option>
                            ))}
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

                    {planError && <p className="plan-error" role="alert">{planError}</p>}

                    <div className="plan-dialog-actions">
                        <button type="button" className="plan-button" onClick={() => planDialogRef.current.close()}>
                            Отмена
                        </button>
                        <button type="submit" className="plan-button plan-button-primary" disabled={isBusy}>
                            Сохранить
                        </button>
                    </div>
                </form>
            </dialog>

            <dialog ref={fixDialogRef} className="plan-dialog" aria-labelledby="fix-dialog-title">
                <form onSubmit={handleFixSubmit} noValidate>
                    <h2 id="fix-dialog-title">Зафиксировать исправление</h2>

                    <div className="plan-field">
                        <label htmlFor="fix-release">Релиз, в котором исправлено</label>
                        <input
                            id="fix-release"
                            name="fixRelease"
                            type="text"
                            placeholder="Например, 1.4.1"
                            maxLength={50}
                            aria-invalid={Boolean(fixErrors.fixRelease)}
                        />
                        {fixErrors.fixRelease && <p className="plan-error">{fixErrors.fixRelease}</p>}
                    </div>

                    <div className="plan-field">
                        <label htmlFor="fix-commits">Ссылки на коммиты / MR</label>
                        <textarea
                            id="fix-commits"
                            name="commits"
                            placeholder="По одной ссылке в строке"
                            rows={3}
                            aria-invalid={Boolean(fixErrors.commits)}
                        />
                        {fixErrors.commits && <p className="plan-error">{fixErrors.commits}</p>}
                    </div>

                    <div className="plan-field">
                        <label htmlFor="fix-comment">Комментарий</label>
                        <textarea id="fix-comment" name="fixComment" placeholder="Что было исправлено" rows={3} maxLength={2000} />
                    </div>

                    {fixError && <p className="plan-error" role="alert">{fixError}</p>}

                    <div className="plan-dialog-actions">
                        <button type="button" className="plan-button" onClick={() => fixDialogRef.current.close()}>
                            Отмена
                        </button>

                        <button type="submit" className="plan-button plan-button-primary" disabled={isBusy}>
                            Отправить на проверку
                        </button>
                    </div>
                </form>
            </dialog>

            <dialog ref={reviewDialogRef} className="plan-dialog" aria-labelledby="review-dialog-title">
                <form onSubmit={(event) => event.preventDefault()} noValidate>
                    <h2 id="review-dialog-title">Проверить исправление</h2>

                    <div className="review-summary">
                        <p className="review-summary-title">Исправлено в релизе {ticket.fixRelease || '—'}</p>
                        <p className="review-summary-text">
                            {[...(ticket.fixCommits || []), ticket.assigneeName].filter(Boolean).join(' · ')}
                        </p>
                    </div>

                    <div className="plan-field">
                        <label htmlFor="review-result">Результат проверки</label>
                        <textarea
                            id="review-result"
                            name="reviewResult"
                            placeholder="Опишите, что проверили (обязательно при возврате)"
                            rows={3}
                            maxLength={2000}
                            aria-invalid={Boolean(reviewError)}
                            aria-describedby={reviewError ? 'review-error' : undefined}
                        />
                        {reviewError && <p id="review-error" className="plan-error" role="alert">{reviewError}</p>}
                    </div>

                    <div className="plan-dialog-actions">
                        <button type="button" className="plan-button" onClick={() => reviewDialogRef.current.close()}>
                            Отмена
                        </button>
                        <button type="button" className="plan-button" onClick={() => handleReview(true)} disabled={isBusy}>
                            Вернуть на доработку
                        </button>
                        <button type="button" className="plan-button plan-button-primary" onClick={() => handleReview(false)} disabled={isBusy}>
                            Закрыть баг
                        </button>
                    </div>
                </form>
            </dialog>

            <dialog ref={deleteDialogRef} className="plan-dialog" aria-labelledby="delete-dialog-title">
                <h2 id="delete-dialog-title">Удалить тикет?</h2>

                <p className="dialog-text">
                    Тикет BUG-{String(ticket.id).padStart(2, '0')} «{ticket.title}» будет удалён вместе с вложениями.
                    Это действие нельзя отменить.
                </p>

                {deleteError && <p className="plan-error" role="alert">{deleteError}</p>}

                <div className="plan-dialog-actions">
                    <button type="button" className="plan-button" onClick={() => deleteDialogRef.current.close()}>
                        Отмена
                    </button>
                    <button type="button" className="plan-button plan-button-danger" onClick={handleDeleteTicket} disabled={isBusy}>
                        Удалить
                    </button>
                </div>
            </dialog>
        </article>
    )
}