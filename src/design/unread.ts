import { ref } from 'vue'
import { social } from '@/mesh/social-api'
import { meshUser } from '@/mesh/session'

export const unreadChatCount = ref(0)
export const unreadNoticeCount = ref(0)
export const totalUnreadCount = ref(0)

let inFlight = false
let pollTimer: ReturnType<typeof setInterval> | null = null

/** Derive combined inbox unread count client-side without requiring a dedicated backend badge endpoint. */
export const refreshUnreadCounts = async (): Promise<void> => {
    if (!meshUser.value || inFlight) {
        if (!meshUser.value) {
            unreadChatCount.value = 0
            unreadNoticeCount.value = 0
            totalUnreadCount.value = 0
        }
        return
    }
    inFlight = true
    try {
        const [conversations, notices] = await Promise.all([
            social.conversations().catch(() => []),
            social.notifications(1, 'interaction').catch(() => ({ records: [] as { isRead: boolean }[] }))
        ])
        const chatTotal = Array.isArray(conversations)
            ? conversations.reduce((sum, item) => sum + (Number(item.unread) || 0), 0)
            : 0
        const noticeTotal = Array.isArray(notices?.records)
            ? notices.records.filter((item) => !item.isRead).length
            : 0
        unreadChatCount.value = chatTotal
        unreadNoticeCount.value = noticeTotal
        totalUnreadCount.value = chatTotal + noticeTotal
    } finally {
        inFlight = false
    }
}

export const startUnreadTracking = (): (() => void) => {
    if (typeof window === 'undefined') return () => {}

    const onVisibleOrFocus = () => {
        if (document.visibilityState === 'visible' && meshUser.value) {
            void refreshUnreadCounts()
        }
    }

    window.addEventListener('focus', onVisibleOrFocus)
    document.addEventListener('visibilitychange', onVisibleOrFocus)

    if (!pollTimer) {
        pollTimer = setInterval(() => {
            if (document.visibilityState === 'visible' && meshUser.value) {
                void refreshUnreadCounts()
            }
        }, 60_000)
    }

    return () => {
        window.removeEventListener('focus', onVisibleOrFocus)
        document.removeEventListener('visibilitychange', onVisibleOrFocus)
        if (pollTimer) {
            clearInterval(pollTimer)
            pollTimer = null
        }
    }
}
