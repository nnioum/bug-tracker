import { request } from './request.js'

export function getNotifications() {
    return request('/api/notifications')
}

export function getUnreadCount() {
    return request('/api/notifications/unread-count')
}

export function markNotificationRead(id) {
    return request(`/api/notifications/${id}/read`, { method: 'PUT' })
}

export function markAllNotificationsRead() {
    return request('/api/notifications/read-all', { method: 'PUT' })
}