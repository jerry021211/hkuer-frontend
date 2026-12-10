import axios, {
    type AxiosError,
    type AxiosRequestConfig,
    type AxiosResponse,
    type InternalAxiosRequestConfig
} from 'axios'
import { API_BASE_URL, type ApiResponse } from './config'
import router from '@/router'
import { clearCachedUserInfo } from './auth'
import { tokenManager } from './token'

// 创建 axios 实例
const request = axios.create({
    baseURL: API_BASE_URL,
    timeout: 10000,
    withCredentials: true, // 支持Cookie跨域
    headers: {
        'Content-Type': 'application/json'
    }
})

// 扩展 axios 类型，拦截器返回的是 data.data 而不是整个 response
declare module 'axios' {
    export interface AxiosInstance {
        get<T = any>(url: string, config?: AxiosRequestConfig): Promise<T>
        post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T>
        put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T>
        delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<T>
        patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T>
    }
}

// Shared in-flight refresh promise so concurrent pre-request and 401 refreshes coalesce within this tab.
let inFlightRefresh: Promise<void> | null = null

// Whether the current user has been detected as banned (blocks all subsequent requests).
let isBanned = false
// Prevent duplicate ban redirects from concurrent requests.
let isHandlingBanned = false

// Public routes that allow guest access and must not trigger 401 redirects.
const publicPaths = [
    '/java/mesh/public/',
    '/java/user/public-key',
    '/java/user/login',
    '/java/user/insert',
    '/java/user/sendverificationcode',
]

// Auth endpoints that must never trigger a pre-request proactive refresh.
const authExemptPaths = [
    '/java/user/login',
    '/java/user/refresh',
    '/java/user/logout',
    '/java/user/public-key',
    '/java/user/insert',
    '/java/user/sendverificationcode',
    '/java/mesh/public/password/',
]

const isPublicUrl = (url: string) => publicPaths.some((path) => url.includes(path))
const isAuthExemptUrl = (url: string) => authExemptPaths.some((path) => url.includes(path))

// Request interceptor
request.interceptors.request.use(
    async (config: InternalAxiosRequestConfig) => {
        // Abort immediately once a ban has been detected.
        if (isBanned) {
            const controller = new AbortController()
            controller.abort()
            config.signal = controller.signal
            return config
        }

        const requestUrl = config.url || ''
        const taggedConfig = config as InternalAxiosRequestConfig & { _retry?: boolean; _skipRefresh?: boolean; _requestStartedAt?: number }

        // Lazy pre-request refresh: only runs when a logged-in user actively makes a request
        // and the short-lived HttpOnly access cookie is nearing or past expiration (0 idle traffic).
        if (!taggedConfig._retry && !taggedConfig._skipRefresh && !isAuthExemptUrl(requestUrl) && shouldProactivelyRefresh()) {
            const isPublic = isPublicUrl(requestUrl)
            try {
                await refreshToken(Date.now(), { redirectOnFailure: !isPublic })
            } catch (refreshError) {
                if (!isPublic) {
                    return Promise.reject(refreshError)
                }
                // Public routes gracefully fall back to guest view once refresh fails.
            }
        }

        // HttpOnly cookies are sent automatically; stamp send time for cross-tab 401 coordination.
        if (import.meta.env.DEV) {
            const fullUrl = config.baseURL ? `${config.baseURL}${config.url}` : config.url
            console.log('[Request]', config.method?.toUpperCase(), fullUrl)
        }
        taggedConfig._requestStartedAt = Date.now()
        return config
    },
    (error: AxiosError) => {
        return Promise.reject(error)
    }
)

/**
 * 跳转到登录页
 */
const redirectToLogin = () => {
    const currentPath = window.location.pathname + window.location.search
    const loginPath = '/login'
    const registerPath = '/register'

    // 如果已经在登录页或注册页，不重复跳转
    if (window.location.pathname === loginPath || window.location.pathname === registerPath) {
        return
    }

    // 跳转到登录页，保存当前路径用于登录后跳转
    router.push({
        path: loginPath,
        query: { redirect: currentPath }
    }).catch(() => { })
}

/**
 * 处理用户封号状态
 * 调用登出接口，清除本地数据，跳转登录页
 */
const handleBannedUser = async () => {
    // 防止多个并发请求同时触发多次处理
    if (isHandlingBanned) {
        return
    }
    isHandlingBanned = true

    // 标记为已封号，阻止所有后续请求
    isBanned = true

    // 1. 调用登出接口（使用原生 axios 绕过拦截器）
    try {
        const logoutUrl = API_BASE_URL
            ? `${API_BASE_URL}/java/user/logout`
            : '/java/user/logout'
        await axios.post(logoutUrl, {}, {
            withCredentials: true,
            timeout: 5000,
            headers: {}
        } as any)
    } catch (error) {
        // 忽略登出失败，继续执行跳转
    }

    // 2. 清除本地数据
    try {
        tokenManager.clearTokens()
        clearCachedUserInfo()
        localStorage.removeItem('last_active_time')
        notifySessionExpired()
    } catch (error) {
        // 忽略清除失败
    }

    // 3. 跳转到登录页，携带封禁标识
    window.location.href = '/login?reason=banned'
}

// Broadcast when a session expires, is revoked, or logs out so reactive stores and sibling tabs sync.
export const AUTH_SESSION_EXPIRED_EVENT = 'auth:session-expired'
export const AUTH_SESSION_EXPIRED_KEY = 'auth_session_expired_at'
const AUTH_ACCESS_EXPIRES_AT_KEY = 'auth_access_expires_at'
const AUTH_REFRESH_COMPLETED_KEY = 'auth_refresh_completed_at'
const AUTH_REFRESH_LOCK_NAME = 'hkuer-auth-refresh'
const DEFAULT_ACCESS_LIFETIME_MS = 15 * 60 * 1000
// Randomized 60-120s lead window spreads renewals across concurrent users to avoid thundering herds.
const PRE_REFRESH_LEAD_MS = 60 * 1000 + Math.floor(Math.random() * 60 * 1000)

const readAccessExpiresAt = (): number => {
    try {
        return Number(localStorage.getItem(AUTH_ACCESS_EXPIRES_AT_KEY) || '0') || 0
    } catch {
        return 0
    }
}

/** Record the non-sensitive access-cookie expiry timestamp after login or refresh. */
export const recordAccessSession = (accessExpiresAt?: number): void => {
    const expiresAt =
        typeof accessExpiresAt === 'number' && Number.isFinite(accessExpiresAt) && accessExpiresAt > Date.now()
            ? accessExpiresAt
            : Date.now() + DEFAULT_ACCESS_LIFETIME_MS
    try {
        localStorage.setItem(AUTH_ACCESS_EXPIRES_AT_KEY, String(expiresAt))
    } catch {
        // Ignore storage write failures in restricted browsing modes.
    }
}

/** Remove the local access-session marker when the session ends. */
export const clearAccessSession = (): void => {
    try {
        localStorage.removeItem(AUTH_ACCESS_EXPIRES_AT_KEY)
    } catch {
        // Ignore storage failures in restricted browsing modes.
    }
}

/** True when this browser holds an active login marker independent of the 5-minute user_info cache. */
export const hasAccessSession = (): boolean => readAccessExpiresAt() > 0

const shouldProactivelyRefresh = (): boolean => {
    const expiresAt = readAccessExpiresAt()
    return expiresAt > 0 && Date.now() >= expiresAt - PRE_REFRESH_LEAD_MS
}

/** Clear the session marker and notify this tab and sibling tabs that authentication ended. */
export const notifySessionExpired = (): void => {
    clearAccessSession()
    if (typeof window !== 'undefined') {
        try {
            localStorage.setItem(AUTH_SESSION_EXPIRED_KEY, String(Date.now()))
        } catch {
            // Ignore storage write failures in restricted browsing modes.
        }
        window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT))
    }
}

const readRefreshCompletedAt = (): number => {
    try {
        return Number(localStorage.getItem(AUTH_REFRESH_COMPLETED_KEY) || '0') || 0
    } catch {
        return 0
    }
}

const markRefreshCompleted = () => {
    try {
        localStorage.setItem(AUTH_REFRESH_COMPLETED_KEY, String(Date.now()))
    } catch {
        // Ignore storage write failures in restricted browsing modes.
    }
}

// Serialize refresh attempts across browser tabs so concurrent requests do not submit the same
// single-use refresh cookie twice and trip backend reuse detection.
const runWithCrossTabRefreshLock = async <T>(work: () => Promise<T>): Promise<T> => {
    if (typeof navigator !== 'undefined' && navigator.locks && typeof navigator.locks.request === 'function') {
        return navigator.locks.request(AUTH_REFRESH_LOCK_NAME, work)
    }
    return work()
}

/**
 * Refresh the access token using the HttpOnly refresh cookie.
 * Coalesces concurrent calls within the current tab and coordinates across tabs via Web Locks.
 */
const refreshToken = async (
    failedRequestStartedAt: number,
    options: { redirectOnFailure?: boolean } = {}
): Promise<void> => {
    const { redirectOnFailure = true } = options
    if (!inFlightRefresh) {
        inFlightRefresh = (async () => {
            await runWithCrossTabRefreshLock(async () => {
                // Another tab rotated both cookies after this request started; skip duplicate refresh.
                if (readRefreshCompletedAt() >= failedRequestStartedAt && !shouldProactivelyRefresh()) {
                    return
                }

                // Use raw axios instead of the intercepted request instance to avoid recursive loops.
                const refreshUrl = API_BASE_URL
                    ? `${API_BASE_URL}/java/user/refresh`
                    : '/java/user/refresh'
                const response = await axios.post<ApiResponse<{ accessToken?: string; accessExpiresAt?: number; userId: string }>>(
                    refreshUrl,
                    {},
                    {
                        withCredentials: true,
                        headers: {} as any,
                    }
                )

                const responseData = response.data as unknown as ApiResponse<{
                    accessToken?: string
                    accessExpiresAt?: number
                    userId: string
                }>

                if (responseData.code !== '200') {
                    throw new Error(responseData.msg || responseData.message || '刷新token失败')
                }

                recordAccessSession(responseData.data?.accessExpiresAt)
                markRefreshCompleted()
            })
        })().finally(() => {
            inFlightRefresh = null
        })
    }

    try {
        await inFlightRefresh
    } catch (error: any) {
        // Refresh failed (expired, logged out, banned, or reuse detected): clear local auth state.
        clearCachedUserInfo()
        tokenManager.clearTokens()
        notifySessionExpired()

        if (redirectOnFailure) {
            redirectToLogin()
        }
        throw error
    }
}

// 响应拦截器
request.interceptors.response.use(
    (response: AxiosResponse<ApiResponse>) => {
        const { data } = response

        // 检查封号状态
        // code 可能是 'BANNED' 或 403999
        const codeStr = String(data.code)
        if (codeStr === 'BANNED' || codeStr === '403999') {
            handleBannedUser()
            // 返回一个永不 resolve 的 Promise，阻止后续逻辑
            return new Promise(() => { })
        }

        // 如果返回的 code 不是 200，视为错误
        if (data.code !== '200') {
            return Promise.reject(Object.assign(new Error(data.msg || data.message || '请求失败'), { code: data.code, data: data.data }))
        }

        // 直接返回 data.data，简化调用方式
        // 现在可以直接使用: const result = await api.get('/path')
        return data.data
    },
    async (error: AxiosError<ApiResponse>) => {
        // 如果请求被取消（因为用户已被封号），静默处理，不触发任何后续逻辑
        if (axios.isCancel(error) || error.code === 'ERR_CANCELED' || isBanned) {
            // 返回一个永不 resolve 的 Promise，阻止所有后续处理
            return new Promise(() => { })
        }

        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean; _skipRefresh?: boolean; _requestStartedAt?: number }

        // 优先处理封号状态：403 + code BANNED 或 403999
        const responseCode = String(error.response?.data?.code || '')
        if (error.response?.status === 403 && (responseCode === 'BANNED' || responseCode === '403999')) {
            // 处理封号状态
            handleBannedUser()

            // 返回一个永不 resolve 的 Promise，阻止重试和后续逻辑
            return new Promise(() => { })
        }

        // 检查是否是公共路径，如果是则不需要刷新token
        const requestUrl = originalRequest.url || ''
        //const isPublicPath = publicPaths.some(path => requestUrl.includes(path))
        const isPublicPath = publicPaths.some(path => {
            const matches = requestUrl.includes(path)
            if (import.meta.env.DEV && matches) {
                console.log('[Public Path Match]', { requestUrl, path, matches })
            }
            return matches
        })

        // 如果是公共路径，直接返回错误，不尝试刷新token
        if (isPublicPath) {
            if (import.meta.env.DEV) {
                console.log('[Public Path Error]', {
                    url: requestUrl,
                    status: error.response?.status,
                    message: error.response?.data?.msg || error.response?.data?.message
                })
            }
            const message = error.response?.data?.msg || error.response?.data?.message || error.message || '请求失败'
            return Promise.reject(new Error(message))
        }

        // Retry once after refreshing when a protected endpoint returns HTTP 401.
        if (error.response?.status === 401 && !originalRequest._retry && !originalRequest._skipRefresh) {
            originalRequest._retry = true
            try {
                await refreshToken(originalRequest._requestStartedAt ?? Date.now(), { redirectOnFailure: true })
                return request(originalRequest)
            } catch (refreshError) {
                return Promise.reject(refreshError)
            }
        }

        // 其他错误直接返回
        // 调试：打印错误信息
        if (import.meta.env.DEV && error.response) {
            console.error('[Response Error]', {
                status: error.response.status,
                statusText: error.response.statusText,
                url: error.config?.url,
                data: error.response.data
            })
        }
        const message = error.response?.data?.msg || error.response?.data?.message || error.message || '请求失败'
        return Promise.reject(new Error(message))
    }
)

export default request
// 导出为 api，方便使用
export const api = request

