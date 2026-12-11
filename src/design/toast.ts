import { reactive } from 'vue'

export type ToastKind = 'success' | 'error' | 'info' | 'loading'

export interface ToastItem {
    id: number
    kind: ToastKind
    text: string
}

let nextToastId = 1
const timers = new Map<number, ReturnType<typeof setTimeout>>()

export const toastItems = reactive<ToastItem[]>([])

export const dismissToast = (id: number): void => {
    const timer = timers.get(id)
    if (timer) {
        clearTimeout(timer)
        timers.delete(id)
    }
    const idx = toastItems.findIndex((item) => item.id === id)
    if (idx !== -1) {
        toastItems.splice(idx, 1)
    }
}

const pushToast = (kind: ToastKind, text: string, durationMs = 2800): number => {
    const id = nextToastId++
    toastItems.push({ id, kind, text })
    if (toastItems.length > 4) {
        const oldest = toastItems[0]
        if (oldest) dismissToast(oldest.id)
    }
    if (durationMs > 0) {
        timers.set(
            id,
            setTimeout(() => dismissToast(id), durationMs)
        )
    }
    return id
}

/** Lightweight accessible toast API for user-facing DingDing Pop pages. */
export const toast = {
    success: (text: string, durationMs = 2600) => pushToast('success', text, durationMs),
    error: (text: string, durationMs = 3400) => pushToast('error', text, durationMs),
    info: (text: string, durationMs = 2600) => pushToast('info', text, durationMs),
    loading: (text: string) => pushToast('loading', text, 0),
    dismiss: dismissToast
}
