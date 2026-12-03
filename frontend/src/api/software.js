import { request } from './request.js'

export function getSoftwareList() {
    return request('/api/software')
}

export function createSoftware(values) {
    return request('/api/software', { method: 'POST', body: JSON.stringify(values) })
}

export function updateSoftware(id, values) {
    return request(`/api/software/${id}`, { method: 'PUT', body: JSON.stringify(values) })
}

export function deleteSoftware(id, userId) {
    return request(`/api/software/${id}?userId=${userId}`, { method: 'DELETE' })
}