import { computed, onBeforeUnmount, onMounted } from 'vue'
import { loadSession, meshUser } from './session'

export function useActivityAccount() {
    const userId = computed(() => meshUser.value?.userId)

    // Login in another tab can replace the shared cookies without navigating this tab.
    // The display cache is only an invalidation hint, never proof of the new identity.
    function switched(e: StorageEvent) {
        if (e.key !== 'user_info' || !e.newValue) return
        try {
            if (JSON.parse(e.newValue)?.data?.userId === userId.value) return
        } catch { return }
        meshUser.value = null
        void loadSession().catch(() => { /* Remain signed out until the server confirms. */ })
    }
    onMounted(() => window.addEventListener('storage', switched))
    onBeforeUnmount(() => window.removeEventListener('storage', switched))
    return userId
}
