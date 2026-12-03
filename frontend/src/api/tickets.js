import { request } from './request.js'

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