import { downloadFile, request } from './request.js'

export function getTickets(filters) {
    const params = new URLSearchParams()

    if (filters.softwareId) {
        params.set('softwareId', filters.softwareId)
    }
    if (filters.status) {
        params.set('status', filters.status)
    }
    if (filters.priority) {
        params.set('priority', filters.priority)
    }
    if (filters.search) {
        params.set('search', filters.search)
    }

    const query = params.toString()
    return request(query ? `/api/tickets?${query}` : '/api/tickets')
}

export function createTicket(values) {
    return request('/api/tickets', { method: 'POST', body: JSON.stringify(values) })
}

export function uploadAttachment(ticketId, file) {
    const body = new FormData()
    body.append('file', file)
    return request(`/api/tickets/${ticketId}/attachments`, { method: 'POST', body })
}

export function getTicket(id) {
    return request(`/api/tickets/${id}`)
}

export function planTicket(id, values) {
    return request(`/api/tickets/${id}/plan`, { method: 'POST', body: JSON.stringify(values) })
}

export function startTicket(id) {
    return request(`/api/tickets/${id}/start`, { method: 'POST' })
}

export function fixTicket(id, values) {
    return request(`/api/tickets/${id}/fix`, { method: 'POST', body: JSON.stringify(values) })
}

export function returnTicket(id, reviewResult) {
    return request(`/api/tickets/${id}/return`, { method: 'POST', body: JSON.stringify({ reviewResult }) })
}

export function closeTicket(id, reviewResult) {
    return request(`/api/tickets/${id}/close`, { method: 'POST', body: JSON.stringify({ reviewResult: reviewResult || null }) })
}

export function downloadAttachment(attachment) {
    return downloadFile(`/api/attachments/${attachment.id}`, attachment.fileName)
}

export function updateTicket(id, values) {
    return request(`/api/tickets/${id}`, { method: 'PUT', body: JSON.stringify(values) })
}

export function deleteTicket(id) {
    return request(`/api/tickets/${id}`, { method: 'DELETE' })
}