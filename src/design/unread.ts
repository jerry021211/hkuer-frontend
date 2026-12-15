import { ref } from 'vue'
import { social } from '@/mesh/social-api'
import { meshUser } from '@/mesh/session'

export const unreadChatCount = ref(0)
export const unreadNoticeCount = ref(0)
export const totalUnreadCount = ref(0)

let inFlight = false
let pollTimer: ReturnType<typeof setInterval> | null = null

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
        const counts = await social.unread().catch(() => null)
        if (!counts) return
        const chatTotal = Number(counts.chat) || 0
        const noticeTotal = (Number(counts.notice) || 0) + (Number(counts.system) || 0)
        unreadChatCount.value = chatTotal
        unreadNoticeCount.value = noticeTotal
        totalUnreadCount.value = Number(counts.total) || (chatTotal + noticeTotal)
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
