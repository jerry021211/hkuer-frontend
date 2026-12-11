import type { RouteLocationRaw, Router } from 'vue-router'

const activeMarks = new Map<HTMLElement, string>()

/** Tag a single DOM node with a unique view-transition-name immediately prior to navigation. */
export const markTransition = (element: HTMLElement | null | undefined, name: string): void => {
    if (!element || typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    clearTransitions()
    element.style.viewTransitionName = name
    activeMarks.set(element, name)
}

export const clearTransitions = (): void => {
    for (const [el] of activeMarks) {
        el.style.viewTransitionName = ''
    }
    activeMarks.clear()
}

/** Navigate using the native View Transitions API when available, falling back instantly otherwise. */
export const navigateWithTransition = async (
    router: Router,
    to: RouteLocationRaw,
    element?: HTMLElement | null,
    transitionName = 'hl-card-morph'
): Promise<void> => {
    const reduced =
        typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function' || reduced) {
        await router.push(to)
        return
    }

    if (element) {
        markTransition(element, transitionName)
    }
    const transition = document.startViewTransition(async () => {
        await router.push(to)
    })
    try {
        await transition.finished
    } finally {
        clearTransitions()
    }
}
