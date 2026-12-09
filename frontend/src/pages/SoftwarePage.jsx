import { useEffect, useRef, useState } from 'react'
import {
    addMember,
    createSoftware,
    deleteSoftware,
    getMembers,
    getSoftwareList,
    removeMember,
    updateSoftware,
} from '../api/software.js'
import { getUsers } from '../api/users.js'
import { useAuth } from '../auth/useAuth.js'

const emptyForm = { name: '', version: '', repositoryUrl: '', description: '' }
const urlPattern = /^https?:\/\/\S+\.\S+$/

const roleLabels = {
    TeamLead: 'Тимлид',
    Tester: 'Тестировщик',
    Developer: 'Разработчик',
}

export default function SoftwarePage() {
    const { user } = useAuth()
    const isTeamLead = user?.role === 'TeamLead'

    const [softwareList, setSoftwareList] = useState([])
    const [status, setStatus] = useState('loading')
    const [loadError, setLoadError] = useState('')
    const [reloadKey, setReloadKey] = useState(0)

    const [form, setForm] = useState(emptyForm)
    const [editingId, setEditingId] = useState(null)
    const [errors, setErrors] = useState({})
    const [formError, setFormError] = useState('')
    const [isSaving, setIsSaving] = useState(false)

    const [deletingItem, setDeletingItem] = useState(null)
    const [deleteError, setDeleteError] = useState('')
    const [isDeleting, setIsDeleting] = useState(false)

    const [membersItem, setMembersItem] = useState(null)
    const [members, setMembers] = useState([])
    const [allUsers, setAllUsers] = useState([])
    const [membersStatus, setMembersStatus] = useState('loading')
    const [membersError, setMembersError] = useState('')
    const [newMemberId, setNewMemberId] = useState('')
    const [isMembersBusy, setIsMembersBusy] = useState(false)

    const formDialogRef = useRef(null)
    const membersDialogRef = useRef(null)
    const deleteDialogRef = useRef(null)

    useEffect(() => {
        let ignore = false

        getSoftwareList()
            .then((items) => {
                if (ignore) {
                    return
                }
                setSoftwareList([...items].sort((a, b) => a.id - b.id))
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

    function openAddDialog() {
        setEditingId(null)
        setForm(emptyForm)
        setErrors({})
        setFormError('')
        formDialogRef.current.showModal()
    }

    function openEditDialog(item) {
        setEditingId(item.id)
        setForm({
            name: item.name,
            version: item.version,
            repositoryUrl: item.repositoryUrl || '',
            description: item.description || '',
        })
        setErrors({})
        setFormError('')
        formDialogRef.current.showModal()
    }

    function changeField(event) {
        setForm({ ...form, [event.target.name]: event.target.value })
    }

    async function handleSubmit(event) {
        event.preventDefault()

        const values = {
            name: form.name.trim(),
            version: form.version.trim(),
            repositoryUrl: form.repositoryUrl.trim(),
            description: form.description.trim(),
        }

        const nextErrors = {}

        if (!values.name) {
            nextErrors.name = 'Введите название ПО'
        }
        if (!values.version) {
            nextErrors.version = 'Введите версию'
        }
        if (!values.repositoryUrl) {
            nextErrors.repositoryUrl = 'Введите ссылку на репозиторий'
        } else if (!urlPattern.test(values.repositoryUrl)) {
            nextErrors.repositoryUrl = 'Введите корректную ссылку, например https://gitlab.com/team/project'
        }

        setErrors(nextErrors)
        setFormError('')

        if (Object.keys(nextErrors).length > 0) {
            return
        }

        setIsSaving(true)

        try {
            if (editingId === null) {
                const created = await createSoftware(values)
                setSoftwareList([...softwareList, created])
            } else {
                const updated = await updateSoftware(editingId, values)
                setSoftwareList(softwareList.map((item) => (item.id === editingId ? updated : item)))
            }
            formDialogRef.current.close()
        } catch (error) {
            if (error.status === 409) {
                setErrors({ name: error.message })
            } else {
                setFormError(error.message)
            }
        } finally {
            setIsSaving(false)
        }
    }

    function openDeleteDialog(item) {
        setDeletingItem(item)
        setDeleteError('')
        deleteDialogRef.current.showModal()
    }

    async function confirmDelete() {
        setIsDeleting(true)
        setDeleteError('')

        try {
            await deleteSoftware(deletingItem.id)
            setSoftwareList(softwareList.filter((item) => item.id !== deletingItem.id))
            deleteDialogRef.current.close()
        } catch (error) {
            setDeleteError(error.message)
        } finally {
            setIsDeleting(false)
        }
    }

    function openMembersDialog(item) {
        setMembersItem(item)
        setMembers([])
        setMembersStatus('loading')
        setMembersError('')
        setNewMemberId('')
        membersDialogRef.current.showModal()

        Promise.all([getMembers(item.id), getUsers()])
            .then(([memberList, userList]) => {
                setMembers(memberList)
                setAllUsers(userList)
                setMembersStatus('ready')
            })
            .catch((error) => {
                setMembersError(error.message)
                setMembersStatus('error')
            })
    }

    async function handleAddMember() {
        if (!newMemberId) {
            setMembersError('Выберите пользователя')
            return
        }

        setIsMembersBusy(true)
        setMembersError('')

        try {
            const member = await addMember(membersItem.id, Number(newMemberId))
            setMembers([...members, member])
            setNewMemberId('')
        } catch (error) {
            setMembersError(error.message)
        } finally {
            setIsMembersBusy(false)
        }
    }

    async function handleRemoveMember(member) {
        setIsMembersBusy(true)
        setMembersError('')

        try {
            await removeMember(membersItem.id, member.userId)
            setMembers(members.filter((item) => item.userId !== member.userId))
        } catch (error) {
            setMembersError(error.message)
        } finally {
            setIsMembersBusy(false)
        }
    }

    const availableUsers = allUsers.filter((item) => !members.some((member) => member.userId === item.id))

    return (
        <>
            <div className="page-header">
                <h1>Программное обеспечение</h1>

                {isTeamLead && (
                    <button type="button" className="primary-button" onClick={openAddDialog}>
                        + Добавить ПО
                    </button>
                )}
            </div>

            {status === 'loading' && (
                <div className="software-empty">
                    <p>Загрузка…</p>
                </div>
            )}

            {status === 'error' && (
                <div className="software-empty">
                    <p>Не удалось загрузить список ПО</p>
                    <p>{loadError}</p>
                    <button type="button" className="plan-button" onClick={retryLoad}>
                        Повторить
                    </button>
                </div>
            )}

            {status === 'ready' && softwareList.length === 0 && (
                <div className="software-empty">
                    <p>ПО пока нет</p>
                    <p>Добавьте первое ПО, чтобы можно было создавать тикеты</p>
                </div>
            )}

            {status === 'ready' && softwareList.length > 0 && (
                <div className="software-table-container">
                    <table className="software-table">
                        <thead>
                            <tr>
                                <th scope="col">Название</th>
                                <th scope="col">Версия</th>
                                <th scope="col">Репозиторий</th>
                                {isTeamLead && <th scope="col" className="software-actions-cell">Действия</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {softwareList.map((item) => (
                                <tr key={item.id}>
                                    <td>{item.name}</td>
                                    <td>{item.version}</td>
                                    <td>
                                        {item.repositoryUrl ? (
                                            <a href={item.repositoryUrl}>
                                                {item.repositoryUrl.replace(/^https?:\/\//, '')}
                                            </a>
                                        ) : (
                                            '—'
                                        )}
                                    </td>
                                    {isTeamLead && (
                                        <td className="software-actions-cell">
                                            <div className="row-actions">
                                                <button type="button" className="row-button" onClick={() => openMembersDialog(item)}>
                                                    Участники
                                                </button>
                                                <button type="button" className="row-button" onClick={() => openEditDialog(item)}>
                                                    Изменить
                                                </button>
                                                <button type="button" className="row-button row-button-danger" onClick={() => openDeleteDialog(item)}>
                                                    Удалить
                                                </button>
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <dialog ref={formDialogRef} className="plan-dialog" aria-labelledby="software-dialog-title">
                <form onSubmit={handleSubmit} noValidate>
                    <h2 id="software-dialog-title">{editingId === null ? 'Добавить ПО' : 'Изменить ПО'}</h2>

                    <div className="plan-field">
                        <label htmlFor="software-name">Название</label>
                        <input
                            id="software-name"
                            name="name"
                            type="text"
                            placeholder="Например, Интернет-магазин"
                            maxLength={200}
                            value={form.name}
                            onChange={changeField}
                            aria-invalid={Boolean(errors.name)}
                        />
                        {errors.name && <p className="plan-error">{errors.name}</p>}
                    </div>

                    <div className="plan-field">
                        <label htmlFor="software-version">Версия</label>
                        <input
                            id="software-version"
                            name="version"
                            type="text"
                            placeholder="1.0.0"
                            maxLength={50}
                            value={form.version}
                            onChange={changeField}
                            aria-invalid={Boolean(errors.version)}
                        />
                        {errors.version && <p className="plan-error">{errors.version}</p>}
                    </div>

                    <div className="plan-field">
                        <label htmlFor="software-repository">Ссылка на репозиторий</label>
                        <input
                            id="software-repository"
                            name="repositoryUrl"
                            type="text"
                            placeholder="https://"
                            maxLength={500}
                            value={form.repositoryUrl}
                            onChange={changeField}
                            aria-invalid={Boolean(errors.repositoryUrl)}
                        />
                        {errors.repositoryUrl && <p className="plan-error">{errors.repositoryUrl}</p>}
                    </div>

                    <div className="plan-field">
                        <label htmlFor="software-description">Описание</label>
                        <textarea
                            id="software-description"
                            name="description"
                            placeholder="Кратко о проекте"
                            rows={3}
                            maxLength={2000}
                            value={form.description}
                            onChange={changeField}
                        />
                    </div>

                    {formError && <p className="plan-error">{formError}</p>}

                    <div className="plan-dialog-actions">
                        <button type="button" className="plan-button" onClick={() => formDialogRef.current.close()}>
                            Отмена
                        </button>
                        <button type="submit" className="plan-button plan-button-primary" disabled={isSaving}>
                            {isSaving ? 'Сохраняем…' : 'Сохранить'}
                        </button>
                    </div>
                </form>
            </dialog>

            <dialog ref={membersDialogRef} className="plan-dialog" aria-labelledby="members-dialog-title">
                <h2 id="members-dialog-title">Участники ПО «{membersItem?.name}»</h2>

                {membersStatus === 'loading' && <p className="dialog-text">Загрузка…</p>}

                {membersStatus === 'ready' && (
                    <>
                        <ul className="members-list">
                            {members.map((member) => (
                                <li key={member.userId} className="members-item">
                                    <span>
                                        {member.name} <span className="members-role">· {roleLabels[member.role]}</span>
                                    </span>
                                    <button
                                        type="button"
                                        className="row-button row-button-danger"
                                        onClick={() => handleRemoveMember(member)}
                                        disabled={isMembersBusy}
                                    >
                                        Убрать
                                    </button>
                                </li>
                            ))}
                        </ul>

                        <div className="plan-field">
                            <label htmlFor="members-new">Добавить участника</label>
                            <div className="members-add">
                                <select
                                    id="members-new"
                                    value={newMemberId}
                                    onChange={(event) => setNewMemberId(event.target.value)}
                                >
                                    <option value="">Выберите пользователя</option>
                                    {availableUsers.map((item) => (
                                        <option key={item.id} value={item.id}>
                                            {item.name} ({roleLabels[item.role]})
                                        </option>
                                    ))}
                                </select>
                                <button type="button" className="plan-button" onClick={handleAddMember} disabled={isMembersBusy}>
                                    Добавить
                                </button>
                            </div>
                        </div>
                    </>
                )}

                {membersError && <p className="plan-error" role="alert">{membersError}</p>}

                <div className="plan-dialog-actions">
                    <button type="button" className="plan-button" onClick={() => membersDialogRef.current.close()}>
                        Закрыть
                    </button>
                </div>
            </dialog>

            <dialog ref={deleteDialogRef} className="plan-dialog" aria-labelledby="software-delete-title">
                <h2 id="software-delete-title">Удалить ПО?</h2>
                <p className="dialog-text">
                    ПО «{deletingItem?.name}» будет удалено из списка. Это действие нельзя отменить.
                </p>

                {deleteError && <p className="plan-error">{deleteError}</p>}

                <div className="plan-dialog-actions">
                    <button type="button" className="plan-button" onClick={() => deleteDialogRef.current.close()}>
                        Отмена
                    </button>
                    <button type="button" className="plan-button plan-button-danger" onClick={confirmDelete} disabled={isDeleting}>
                        {isDeleting ? 'Удаляем…' : 'Удалить'}
                    </button>
                </div>
            </dialog>
        </>
    )
}