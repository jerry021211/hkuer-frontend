import { onBeforeUnmount, onMounted, ref } from 'vue'

/** Reactive viewport breakpoint and reduced-motion queries aligned with DingDing Pop layout rules. */
export function useBreakpoint() {
    const isMobile = ref(typeof window !== 'undefined' ? window.innerWidth < 1024 : false)
    const isCompactDesktop = ref(typeof window !== 'undefined' ? window.innerWidth >= 1024 && window.innerWidth < 1280 : false)
    const isWideDesktop = ref(typeof window !== 'undefined' ? window.innerWidth >= 1280 : true)
    const prefersReducedMotion = ref(
        typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
    )

    let mobileQuery: MediaQueryList | null = null
    let wideQuery: MediaQueryList | null = null
    let motionQuery: MediaQueryList | null = null

    const sync = () => {
        if (typeof window === 'undefined') return
        const width = window.innerWidth
        isMobile.value = width < 1024
        isCompactDesktop.value = width >= 1024 && width < 1280
        isWideDesktop.value = width >= 1280
        if (motionQuery) {
            prefersReducedMotion.value = motionQuery.matches
        }
    }

    onMounted(() => {
        if (typeof window === 'undefined') return
        mobileQuery = window.matchMedia('(max-width: 1023.98px)')
        wideQuery = window.matchMedia('(min-width: 1280px)')
        motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
        sync()
        mobileQuery.addEventListener('change', sync)
        wideQuery.addEventListener('change', sync)
        motionQuery.addEventListener('change', sync)
    })

    onBeforeUnmount(() => {
        mobileQuery?.removeEventListener('change', sync)
        wideQuery?.removeEventListener('change', sync)
        motionQuery?.removeEventListener('change', sync)
    })

    return {
        isMobile,
        isCompactDesktop,
        isWideDesktop,
        prefersReducedMotion
    }
}
