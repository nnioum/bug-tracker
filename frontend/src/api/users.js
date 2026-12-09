import { request } from './request.js'

export function getDevelopers() {
    return request('/api/users?role=Developer')
}

export function getUsers() {
    return request('/api/users')
}