import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { activities, type Activity, type Mine } from './activity-api'
import {
    knownRejection, loadPending, pendingKey, phaseAt, registrationAction, savePending, type PendingActivity
} from './activity'
import { useActivityAccount } from './useActivityAccount'

export function useActivityRegistration(id: string) {
    const userId = useActivityAccount()
    const activity = ref<Activity>(), mine = ref<Mine>(), pending = ref<PendingActivity>()
    const error = ref(''), warning = ref(''), message = ref('')
    const busy = ref(false), checking = ref(false), confirming = ref(false), loading = ref(false)
    const now = ref(Date.now()), offset = ref(0)
    const phase = computed(() => activity.value ? phaseAt(activity.value, now.value) : 'DRAFT')
    const action = computed(() => registrationAction(phase.value, userId.value, mine.value))
    const key = computed(() => userId.value ? pendingKey(userId.value, id) : '')
    const attempts = ref(0)
    const canRetry = computed(() => !!pending.value && !checking.value && !busy.value && !loading.value && attempts.value >= 2)
    let sequence = 0, clock = 0, retryTimer = 0, edgeTimer = 0
    let writing: AbortController | undefined

    function remember(op?: PendingActivity) {
        pending.value = op
        if (key.value) savePending(key.value, op)
    }

    function accept(result: Mine) {
        if (result.activityId !== id || (mine.value && result.version < mine.value.version)) return
        mine.value = result
        if (result.activityCancelled) remember()
    }

    async function loadActivity(request: number) {
        try {
            const data = await activities.detail(id)
            if (sequence !== request) return
            offset.value = Date.parse(data.serverNow) - Date.now()
            now.value = Date.now() + offset.value
            activity.value = data
            error.value = ''
        } catch (e) {
            if (sequence !== request) return
            if (!activity.value) error.value = (e as Error).message || '请稍后重试'
            else warning.value = '活动信息更新失败，请稍后刷新。'
        }
    }

    async function loadMine(request: number) {
        if (!userId.value) return
        try {
            const result = await activities.mine(id)
            if (request === sequence) accept(result)
        } catch {
            if (request === sequence) warning.value = '未能更新你的报名状态，请刷新后再试。'
        }
    }

    async function refresh() {
        if (busy.value) return
        window.clearTimeout(retryTimer)
        const request = ++sequence
        warning.value = ''
        loading.value = true
        checking.value = false
        await Promise.all([loadActivity(request), pending.value ? checkReceipt() : loadMine(request)])
        if (request !== sequence) return
        loading.value = false
    }

    async function checkReceipt() {
        const op = pending.value
        if (!op || checking.value || busy.value || document.hidden) return
        const request = sequence
        checking.value = true
        try {
            const result = await activities.receipt(id, op.requestKey)
            if (request !== sequence) return
            accept(result)
            remember()
            message.value = '已查到原操作，以下为当前报名状态。'
            if (!loading.value) await loadActivity(request)
        } catch {
            if (request !== sequence) return
            await loadMine(request)
            if (request !== sequence || !pending.value) return
            if (mine.value && mine.value.version > op.expectedVersion) {
                remember()
                message.value = '报名记录已更新，以下为最新状态。'
                return
            }
            // Missing receipt can mean that the transaction hasn't committed yet.
            const delays = [1000, 2500, 5000]
            const delay = delays[attempts.value++]
            if (delay) retryTimer = window.setTimeout(checkReceipt, delay)
        } finally {
            if (request === sequence) checking.value = false
        }
    }

    async function submit() {
        if (!userId.value || busy.value || checking.value || confirming.value) return
        const original = pending.value
        if (original && !canRetry.value) return
        const intent = action.value
        if (!original && (warning.value || !mine.value || (intent !== 'register' && intent !== 'cancel'))) return
        const op: PendingActivity = original ?? {
            requestKey: crypto.randomUUID(), expectedVersion: mine.value!.version,
            action: intent === 'cancel' ? 'cancel' : 'register'
        }
        window.clearTimeout(retryTimer)
        const request = ++sequence
        const controller = new AbortController()
        writing = controller
        attempts.value = 0
        loading.value = false
        busy.value = true
        message.value = ''
        remember(op)
        try {
            const result = await activities.submit(id, op.action, {
                requestKey: op.requestKey, expectedVersion: op.expectedVersion
            }, controller.signal)
            if (request !== sequence) return
            accept(result)
            remember()
            if (!result.activityCancelled) message.value = result.status === 'CONFIRMED' ? '报名成功' : '已取消报名'
        } catch (e) {
            if (request !== sequence) return
            if (knownRejection(e)) {
                const err = e as Error & { code?: string; response?: { headers?: Record<string, string> } }
                const wait = Number(err.response?.headers?.['retry-after'])
                message.value = err.code === '429' ? (wait > 0 ? `操作频繁，请 ${wait} 秒后再试。` : '操作频繁，请稍后再试。') : err.message
                // A rate limit or auth error on retry does not resolve the first attempt.
                if (!original || ['400', '409', '422'].includes(String(err.code))) remember()
            }
        } finally {
            if (request === sequence) {
                busy.value = false
                writing = undefined
                await refresh()
            }
        }
    }

    function reset() {
        sequence++
        writing?.abort()
        window.clearTimeout(retryTimer)
        window.clearTimeout(edgeTimer)
        confirming.value = busy.value = checking.value = false
        mine.value = undefined
        message.value = ''
        attempts.value = 0
        pending.value = key.value ? loadPending(key.value) : undefined
    }

    function resume() {
        if (document.hidden) return
        now.value = Date.now() + offset.value
        if (!loading.value) void refresh()
    }
    watch(userId, () => { reset(); void refresh() }, { immediate: true, flush: 'sync' })
    watch(phase, (next, previous) => {
        confirming.value = false
        if (!activity.value || previous === 'DRAFT' || loading.value || document.hidden) return
        if (next === 'OPEN' || next === 'CLOSED' || next === 'ENDED') {
            window.clearTimeout(edgeTimer)
            edgeTimer = window.setTimeout(refresh, Math.random() * 900)
        }
    })
    onMounted(() => {
        clock = window.setInterval(() => {
            if (!document.hidden) now.value = Date.now() + offset.value
        }, 500)
        document.addEventListener('visibilitychange', resume)
        window.addEventListener('online', resume)
    })
    onBeforeUnmount(() => {
        reset()
        window.clearInterval(clock)
        document.removeEventListener('visibilitychange', resume)
        window.removeEventListener('online', resume)
    })

    return { activity, mine, phase, action, pending, now, error, warning, message, busy, checking,
        loading, confirming, canRetry, refresh, submit }
}
