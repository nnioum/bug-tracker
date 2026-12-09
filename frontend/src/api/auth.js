import { request } from './request.js'

export function registerUser(values) {
    return request('/api/auth/register', { method: 'POST', body: JSON.stringify(values) })
}