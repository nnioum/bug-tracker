    import { useState } from 'react'
import { Link } from 'react-router'
import { registerUser } from '../api/auth.js'
import { useAuth } from '../auth/useAuth.js'

const roleOptions = [
    { value: 'Tester', label: 'Тестировщик' },
    { value: 'Developer', label: 'Разработчик' },
    { value: 'TeamLead', label: 'Тимлид' },
]

export default function RegisterPage() {
    const { login } = useAuth()
    const [form, setForm] = useState({ name: '', login: '', password: '', role: '' })
    const [error, setError] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)

    function changeField(event) {
        setForm({ ...form, [event.target.name]: event.target.value })
    }

    async function handleSubmit(event) {
        event.preventDefault()

        const name = form.name.trim()
        const loginValue = form.login.trim()

        if (!name || !loginValue || !form.password || !form.role) {
            setError('Заполните все поля')
            return
        }
        if (form.password.length < 4) {
            setError('Пароль должен быть не короче 4 символов')
            return
        }

        setError('')
        setIsSubmitting(true)

        try {
            await registerUser({ name, login: loginValue, password: form.password, role: form.role })
        } catch (registerError) {
            setError(registerError.message)
            setIsSubmitting(false)
            return
        }

        const result = await login(loginValue, form.password)
        setIsSubmitting(false)

        if (!result.ok) {
            setError(result.message)
        }
    }

    const inputClass = error ? 'login-input login-input-error' : 'login-input'

    return (
        <div className="login-page">
            <form className="login-card" onSubmit={handleSubmit} noValidate>
                <h1 className="login-title">Регистрация</h1>
                <p className="login-subtitle">Создайте учётную запись</p>

                <label className="login-field">
                    Имя
                    <input className={inputClass} name="name" type="text" maxLength={100} value={form.name} onChange={changeField} />
                </label>

                <label className="login-field">
                    Логин
                    <input className={inputClass} name="login" type="text" maxLength={100} value={form.login} onChange={changeField} />
                </label>

                <label className="login-field">
                    Пароль
                    <input className={inputClass} name="password" type="password" maxLength={200} value={form.password} onChange={changeField} />
                </label>

                <label className="login-field">
                    Роль
                    <select className={inputClass} name="role" value={form.role} onChange={changeField}>
                        <option value="">Выберите роль</option>
                        {roleOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                </label>

                {error && <p className="login-error">{error}</p>}

                <button className="login-button" type="submit" disabled={isSubmitting}>
                    {isSubmitting ? 'Создаём…' : 'Зарегистрироваться'}
                </button>

                <p className="login-switch">
                    Уже есть аккаунт? <Link to="/login">Войти</Link>
                </p>
            </form>
        </div>
    )
}