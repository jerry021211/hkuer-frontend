import { api } from '@/utils/request'

export interface ModerationStatus {
    postId: string
    title: string
    version: number
    kind?: string | null
    postStatus: number
    reviewStatus: string
    reason?: string | null
    matchedAdWords?: string[]
    canEdit: boolean
    canRetry: boolean
    canDecide: boolean
    lastError?: string
    attempts?: number
    requestId?: string
    textSnapshot?: string
}

export const moderationApi = {
    status: (id: string) => api.get<ModerationStatus>(`/java/post/${encodeURIComponent(id)}/moderation`),
    retry: (id: string, version: number) => api.post(`/java/console/moderation/${encodeURIComponent(id)}/retry`, { version }),
    decide: (id: string, version: number, approve: boolean, reason: string) =>
        api.post(`/java/console/moderation/${encodeURIComponent(id)}/decision`, { version, approve, reason })
}

export function postStatusText(status: number) {
    return ({ 1: '已发布', 2: '已下架', 3: '待处理', 4: '审核中', 5: '未通过审核' } as Record<number, string>)[status] || '待处理'
}

/** Reuse the same key after a lost response, but never reuse it for a different payload. */
export function submissionKey() {
    let signature = '', key = ''
    return (payload: unknown) => {
        const next = JSON.stringify(payload)
        if (next !== signature || !key) { signature = next; key = crypto.randomUUID() }
        return key
    }
}
