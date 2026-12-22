import type { Activity, ActivityPhase, ActivityWrite, Mine } from './activity-api'

export const phaseLabel: Record<ActivityPhase, string> = {
    DRAFT: '草稿', UPCOMING: '即将开放', OPEN: '可报名', FULL: '名额已满',
    CLOSED: '已截止', ENDED: '已结束', CANCELLED: '活动已取消'
}

const hkDate = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Hong_Kong', year: 'numeric', month: 'long', day: 'numeric', weekday: 'short'
})
const hkClock = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Hong_Kong', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
})

export function hkTime(iso: string, end?: string): string {
    const date = new Date(iso)
    const day = hkDate.format(date)
    const start = day + ' ' + hkClock.format(date)
    if (!end) return start
    const until = new Date(end)
    return start + ' – ' + (hkDate.format(until) === day ? hkClock.format(until) : hkTime(end))
}

export function countdown(ms: number) {
    const s = Math.max(0, Math.ceil(ms / 1000))
    const days = Math.floor(s / 86400)
    const clock = [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]
        .map(n => String(n).padStart(2, '0')).join(':')
    return (days ? days + ' 天 ' : '') + clock
}

// Estimate time only for presenting controls between server refreshes. The write decides availability.
export function phaseAt(a: Activity, now: number): ActivityPhase {
    if (a.status === 'CANCELLED' || a.status === 'DRAFT') return a.status
    if (now >= Date.parse(a.endsAt)) return 'ENDED'
    if (a.status === 'STOPPED' || now >= Date.parse(a.closesAt)) return 'CLOSED'
    if (now < Date.parse(a.opensAt)) return 'UPCOMING'
    return a.confirmedCount >= a.capacity ? 'FULL' : 'OPEN'
}

export function registrationLabel(a: Activity, mine?: Mine) {
    if (a.status === 'CANCELLED' || mine?.activityCancelled) return '活动已取消'
    if (mine?.status === 'CONFIRMED') return '已报名'
    if (mine?.status === 'CANCELLED') return '已退出'
    return a.status === 'STOPPED' && a.phase === 'CLOSED' ? '提前停报' : phaseLabel[a.phase]
}

export function registrationAction(phase: ActivityPhase, userId: string | undefined, mine?: Mine) {
    if (phase === 'CANCELLED' || mine?.activityCancelled || phase === 'DRAFT') return 'none'
    if (mine?.status === 'CONFIRMED') return mine.canCancel ? 'cancel' : 'none'
    if (phase === 'CLOSED' || phase === 'ENDED') return 'none'
    if (!userId) return 'login'
    if (!mine) return 'none'
    if (!mine.eligible) return mine.reason === 'HKU_REQUIRED' ? 'verify' : 'none'
    if (phase === 'FULL') return 'refresh'
    return phase === 'OPEN' ? 'register' : 'none'
}

export interface PendingActivity extends ActivityWrite {
    action: 'register' | 'cancel'
}

// Keep an uncertain write across refreshes, scoped to one tab, account and activity.
export function pendingKey(userId: string, id: string) {
    return 'activity.pending.' + JSON.stringify([userId, id])
}

const inMemory = new Map<string, PendingActivity>()
export function savePending(key: string, pending?: PendingActivity) {
    if (pending) inMemory.set(key, pending)
    else inMemory.delete(key)
    try {
        if (pending) sessionStorage.setItem(key, JSON.stringify(pending))
        else sessionStorage.removeItem(key)
    } catch { /* Private browsing can disable storage. */ }
}

export function loadPending(key: string): PendingActivity | undefined {
    if (inMemory.has(key)) return inMemory.get(key)
    try {
        const op = JSON.parse(sessionStorage.getItem(key) || 'null')
        if (op && ['register', 'cancel'].includes(op.action) && Number.isSafeInteger(op.expectedVersion)
            && op.expectedVersion >= 0 && typeof op.requestKey === 'string' && /^[a-f0-9-]{36}$/i.test(op.requestKey))
            return op
    } catch { /* Ignore corrupt or inaccessible session data. */ }
}

export function knownRejection(err: unknown) {
    const e = err as { code?: string; status?: number }
    return ['400', '401', '403', '404', '409', '422', '429', 'BANNED'].includes(String(e?.status || e?.code))
}
