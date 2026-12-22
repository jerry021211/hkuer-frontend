import { api } from '@/utils/request'
import type { Page } from './api'

export const activityCategories = ['招聘', '讲座', '社团', '体育', '文娱', '其他'] as const
export type ActivityCategory = typeof activityCategories[number]
export type ActivityStatus = 'DRAFT' | 'PUBLISHED' | 'STOPPED' | 'CANCELLED'
export type ActivityPhase = 'DRAFT' | 'UPCOMING' | 'OPEN' | 'FULL' | 'CLOSED' | 'ENDED' | 'CANCELLED'
export interface ActivityDraft {
    title: string
    organizer: string
    location: string
    description: string
    category: ActivityCategory
    capacity: number
    eligibility: 'HKU' | 'LOGIN'
    opensAt: string
    closesAt: string
    startsAt: string
    endsAt: string
}

export interface Activity extends ActivityDraft {
    id: string
    status: ActivityStatus
    phase: ActivityPhase
    version: number
    confirmedCount: number
    serverNow: string
}

export interface ActivityWrite {
    requestKey: string
    expectedVersion: number
}

export interface Mine {
    activityId: string
    registrationId?: string
    status: 'NONE' | 'CONFIRMED' | 'CANCELLED'
    version: number
    eligible: boolean
    reason?: 'HKU_REQUIRED' | 'MUTED'
    canCancel: boolean
    confirmedAt?: string
    cancelledAt?: string
    activityCancelled: boolean
}

export interface ActivityMember {
    id: string
    nickname: string
    userId: string
    status: 'CONFIRMED' | 'CANCELLED'
    version: number
    confirmedAt: string
    cancelledAt?: string
}

export interface ActivityOperation {
    id: string
    actorId: string
    action: 'CREATE' | 'EDIT' | 'PUBLISH' | 'STOP' | 'CANCEL_ACTIVITY' | 'REGISTER' | 'CANCEL_REGISTRATION'
    reason?: string
    createdAt: string
    version: number
}

type Pagination = { current?: number; size?: number }
type Filters = Pagination & { phase?: ActivityPhase | ''; category?: ActivityCategory | '' }
type MyActivity = { activity: Activity; registration: Mine }
const publicPath = '/java/mesh/public/activities'
const actions = '/java/mesh/activities'
const adminPath = '/java/console/activities'

export const activities = {
    list: (params: Filters) => api.get<Page<Activity>>(publicPath, { params }),
    detail: (id: string) => api.get<Activity>(`${publicPath}/${id}`),
    mine: (id: string) => api.get<Mine>(`${actions}/${id}/mine`),
    history: (params: Pagination) => api.get<Page<MyActivity>>('/java/mesh/me/activities', { params }),
    receipt: (id: string, key: string) => api.get<Mine>(`${actions}/${id}/operations/${encodeURIComponent(key)}`),
    submit: (id: string, action: 'register' | 'cancel', body: ActivityWrite, signal: AbortSignal) =>
        api.post<Mine>(`${actions}/${id}/${action}`, body, { signal })
}

export const adminActivities = {
    list: (params: Filters) => api.get<Page<Activity>>(adminPath, { params }),
    detail: (id: string) => api.get<Activity>(`${adminPath}/${id}`),
    create: (body: ActivityDraft & ActivityWrite) => api.post<Activity>(adminPath, body),
    edit: (id: string, body: ActivityDraft & ActivityWrite) => api.post<Activity>(`${adminPath}/${id}/edit`, body),
    publish: (id: string, body: ActivityWrite) => api.post<Activity>(`${adminPath}/${id}/publish`, body),
    stop: (id: string, body: ActivityWrite & { reason: string }) => api.post<Activity>(`${adminPath}/${id}/stop`, body),
    cancel: (id: string, body: ActivityWrite & { reason: string }) => api.post<Activity>(`${adminPath}/${id}/cancel`, body),
    registrations: (id: string, params: Pagination & { status?: ActivityMember['status'] | '' }) =>
        api.get<Page<ActivityMember>>(`${adminPath}/${id}/registrations`, { params }),
    operations: (id: string, params: Pagination) =>
        api.get<Page<ActivityOperation>>(`${adminPath}/${id}/operations`, { params })
}
