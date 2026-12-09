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

export function deleteSoftware(id) {
    return request(`/api/software/${id}`, { method: 'DELETE' })
}

export function getMembers(id) {
    return request(`/api/software/${id}/members`)
}

export function addMember(id, userId) {
    return request(`/api/software/${id}/members`, { method: 'POST', body: JSON.stringify({ userId }) })
}

export function removeMember(id, userId) {
    return request(`/api/software/${id}/members/${userId}`, { method: 'DELETE' })
}