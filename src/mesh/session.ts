import { ref } from 'vue'
import {
    api,
    AUTH_SESSION_EXPIRED_EVENT,
    AUTH_SESSION_EXPIRED_KEY,
    hasAccessSession,
    recordAccessSession
} from '@/utils/request'
import { logout } from '@/api/user'
import { getCurrentUser } from '@/utils/auth'
export interface MeshSession {
    userId: string
    nickname: string
    avatar?: string
    usertype: number
}
export const meshUser = ref<MeshSession | null>(null)
export const authDialog = ref<'login' | 'register' | null>(null)

// Clear reactive mesh session state whenever this tab or a sibling tab reports a revoked/expired session.
if (typeof window !== 'undefined') {
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, () => {
        meshUser.value = null
    })
    window.addEventListener('storage', (event) => {
        if (event.key === AUTH_SESSION_EXPIRED_KEY) {
            meshUser.value = null
        }
    })
}
export async function loadSession() {
    meshUser.value = await api.get<MeshSession | null>('/java/mesh/public/session')
    // Seed the expiry marker for already-authenticated browsers upgraded from older builds.
    if (meshUser.value && !hasAccessSession()) {
        recordAccessSession()
    }
    // A public endpoint permits guests; renew an expired session through the authenticated
    // endpoint whenever this browser still holds a session marker or legacy user cache.
    if (!meshUser.value && (hasAccessSession() || localStorage.getItem('user_info'))) {
        if (await getCurrentUser(true)) {
            meshUser.value = await api.get<MeshSession | null>('/java/mesh/public/session')
        }
    }
    return meshUser.value
}
export function requireSession() {
    if (!meshUser.value) {
        authDialog.value = 'login'
        return false
    }
    return true
}
export async function endSession() {
    await logout()
    meshUser.value = null
}
