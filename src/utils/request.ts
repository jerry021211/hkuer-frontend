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
    withCredentials: true,
    // Disable Axios built-in XSRF handling so malformed cookies cannot throw and GETs stay header-free.
    xsrfCookieName: '',
    xsrfHeaderName: '',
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
    '/java/user/csrf',
    '/java/user/public-key',
    '/java/user/login',
    '/java/user/insert',
    '/java/user/sendverificationcode',
]

// Auth endpoints that must never trigger a pre-request proactive refresh.
const authExemptPaths = [
    '/java/user/csrf',
    '/java/user/login',
    '/java/user/refresh',
    '/java/user/logout',
    '/java/user/public-key',
    '/java/user/insert',
    '/java/user/sendverificationcode',
    '/java/mesh/public/password/',
]

const CSRF_COOKIE_NAME = 'XSRF-TOKEN'
const CSRF_HEADER_NAME = 'X-XSRF-TOKEN'
const CSRF_TOKEN_ERROR_MESSAGE = 'Invalid or missing CSRF token'
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'DELETE', 'PATCH'])

// Coalesce concurrent CSRF bootstrap calls before the first state-changing request.
let inFlightCsrfBootstrap: Promise<string> | null = null
// In-memory CSRF token cache when API_BASE_URL points to a separate origin whose cookies are not on document.cookie.
let crossOriginCsrfToken: string | null = null

const isPublicUrl = (url: string) => publicPaths.some((path) => url.includes(path))
const isAuthExemptUrl = (url: string) => authExemptPaths.some((path) => url.includes(path))
const isStateChangingMethod = (method?: string) => STATE_CHANGING_METHODS.has((method || 'GET').toUpperCase())

const isSameOriginApi = (): boolean => {
    if (!API_BASE_URL || typeof window === 'undefined' || !window.location?.origin) {
        return true
    }
    try {
        return new URL(API_BASE_URL, window.location.origin).origin === window.location.origin
    } catch {
        return true
    }
}

const isCsrfTokenRejection = (error: any): boolean => {
    if (error?.response?.status !== 403) return false
    const msg = error?.response?.data?.msg || error?.response?.data?.message
    return msg === CSRF_TOKEN_ERROR_MESSAGE
}

/** Read the readable double-submit CSRF cookie issued by the backend. */
export const readCsrfToken = (): string | null => {
    if (typeof document === 'undefined' || !document.cookie) {
        return null
    }
    const entries = document.cookie.split(';')
    for (const entry of entries) {
        const eqIndex = entry.indexOf('=')
        if (eqIndex <= 0) continue
        const name = entry.slice(0, eqIndex).trim()
        if (name !== CSRF_COOKIE_NAME) continue
        const rawValue = entry.slice(eqIndex + 1).trim()
        if (!rawValue) return null
        try {
            return decodeURIComponent(rawValue)
        } catch {
            return rawValue
        }
    }
    return null
}

const fetchCsrfToken = async (): Promise<string> => {
    if (!inFlightCsrfBootstrap) {
        const csrfUrl = API_BASE_URL ? `${API_BASE_URL}/java/user/csrf` : '/java/user/csrf'
        const sameOrigin = isSameOriginApi()
        inFlightCsrfBootstrap = axios
            .get<AxiosResponse<ApiResponse<{ csrfToken?: string }>>>(csrfUrl, {
                withCredentials: true,
                timeout: 5000,
                xsrfCookieName: '',
                xsrfHeaderName: '',
            })
            .then((response) => {
                const payload = (response as unknown as AxiosResponse<ApiResponse<{ csrfToken?: string }>>).data
                const bodyToken = payload?.data?.csrfToken || null
                const token = sameOrigin ? (readCsrfToken() || bodyToken) : bodyToken
                if (!token) {
                    throw Object.assign(new Error('Failed to acquire CSRF token'), { code: 'CSRF_BOOTSTRAP_FAILED' })
                }
                if (!sameOrigin) {
                    crossOriginCsrfToken = token
                }
                return token
            })
            .catch((error) => {
                if (error?.code === 'CSRF_BOOTSTRAP_FAILED') {
                    throw error
                }
                throw Object.assign(new Error(error?.message || 'Failed to acquire CSRF token'), {
                    code: 'CSRF_BOOTSTRAP_FAILED',
                    cause: error,
                })
            })
            .finally(() => {
                inFlightCsrfBootstrap = null
            })
    }
    return inFlightCsrfBootstrap
}

/** Ensure a CSRF token is available for the configured API origin before sending a state-changing request. */
export const ensureCsrfToken = async (): Promise<string> => {
    if (isSameOriginApi()) {
        const existing = readCsrfToken()
        if (existing) {
            return existing
        }
    } else if (crossOriginCsrfToken) {
        return crossOriginCsrfToken
    }
    return fetchCsrfToken()
}

/** Recover a fresh CSRF token after a pre-handler 403 token mismatch (e.g. concurrent cookie rotation). */
const recoverCsrfToken = async (sentToken?: string | null): Promise<string> => {
    if (isSameOriginApi()) {
        const current = readCsrfToken()
        if (current && current !== sentToken) {
            return current
        }
    } else {
        crossOriginCsrfToken = null
    }
    return fetchCsrfToken()
}

const setRequestHeader = (config: InternalAxiosRequestConfig, name: string, value: string): void => {
    if (config.headers && typeof config.headers.set === 'function') {
        config.headers.set(name, value)
        return
    }
    config.headers = Object.assign(config.headers || {}, { [name]: value }) as InternalAxiosRequestConfig['headers']
}

type TaggedRequestConfig = InternalAxiosRequestConfig & {
    _retry?: boolean
    _csrfRetry?: boolean
    _skipRefresh?: boolean
    _skipRedirect?: boolean
    _requestStartedAt?: number
    _csrfTokenSent?: string
    _csrfTokenOverride?: string
    _sessionGeneration?: string
}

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
        const taggedConfig = config as TaggedRequestConfig

        // Lazy pre-request refresh: only runs when a logged-in user actively makes a request
        // and the short-lived HttpOnly access cookie is nearing or past expiration (0 idle traffic).
        if (!taggedConfig._retry && !taggedConfig._csrfRetry && !taggedConfig._skipRefresh && !isAuthExemptUrl(requestUrl) && shouldProactivelyRefresh()) {
            const isPublic = isPublicUrl(requestUrl)
            const shouldRedirect = !isPublic && !taggedConfig._skipRedirect
            try {
                await refreshToken(Date.now(), { redirectOnFailure: shouldRedirect })
            } catch (refreshError) {
                if (!isPublic) {
                    return Promise.reject(refreshError)
                }
                // Public routes gracefully fall back to guest view once refresh fails.
            }
        }

        // Stamp originating session generation so CSRF retries and ban handlers never cross an account switch.
        if (!taggedConfig._sessionGeneration) {
            taggedConfig._sessionGeneration = readSessionGeneration()
        }

        // Attach double-submit CSRF header on every state-changing request (including 401 and CSRF retries).
        if (isStateChangingMethod(config.method)) {
            const csrfToken = taggedConfig._csrfTokenOverride || (await ensureCsrfToken())
            delete taggedConfig._csrfTokenOverride
            taggedConfig._csrfTokenSent = csrfToken
            setRequestHeader(config, CSRF_HEADER_NAME, csrfToken)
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
const handleBannedUser = async (originatingGeneration?: string) => {
    // 防止多个并发请求同时触发多次处理
    if (isHandlingBanned) {
        return
    }
    if (originatingGeneration && readSessionGeneration() !== originatingGeneration) {
        return
    }
    const targetGeneration = originatingGeneration || readSessionGeneration()
    isHandlingBanned = true

    // 标记为已封号，阻止所有后续请求
    isBanned = true

    // 1. 调用登出接口（使用原生 axios 绕过拦截器）
    try {
        const logoutUrl = API_BASE_URL
            ? `${API_BASE_URL}/java/user/logout`
            : '/java/user/logout'
        // Echo the double-submit CSRF token and retry once on pre-handler CSRF token mismatch.
        const postLogout = (token: string) =>
            axios.post(logoutUrl, {}, {
                withCredentials: true,
                timeout: 5000,
                xsrfCookieName: '',
                xsrfHeaderName: '',
                headers: { [CSRF_HEADER_NAME]: token }
            } as any)
        const csrfToken = await ensureCsrfToken()
        try {
            if (readSessionGeneration() === targetGeneration) {
                await postLogout(csrfToken)
            }
        } catch (logoutError) {
            if (!isCsrfTokenRejection(logoutError) || readSessionGeneration() !== targetGeneration) {
                throw logoutError
            }
            await postLogout(await recoverCsrfToken(csrfToken))
        }
    } catch (error) {
        // 忽略登出失败，继续执行跳转
    }

    // 2. Clear local state only if the browser is still on the banned session generation.
    if (readSessionGeneration() === targetGeneration) {
        try {
            tokenManager.clearTokens()
            clearCachedUserInfo()
            localStorage.removeItem('last_active_time')
            notifySessionExpired()
        } catch (error) {
            // 忽略清除失败
        }
    }

    // 3. 跳转到登录页，携带封禁标识
    window.location.href = '/login?reason=banned'
}

// Broadcast when a session expires, is revoked, or logs out so reactive stores and sibling tabs sync.
export const AUTH_SESSION_EXPIRED_EVENT = 'auth:session-expired'
export const AUTH_SESSION_EXPIRED_KEY = 'auth_session_expired_at'
const AUTH_ACCESS_SESSION_KEY = 'auth_access_session'
const AUTH_SESSION_GENERATION_KEY = 'auth_session_generation'
const LEGACY_AUTH_ACCESS_EXPIRES_AT_KEY = 'auth_access_expires_at'
const LEGACY_AUTH_ACCESS_REFRESH_AFTER_KEY = 'auth_access_refresh_after'
const AUTH_REFRESH_COMPLETED_KEY = 'auth_refresh_completed_at'
const AUTH_REFRESH_LOCK_NAME = 'hkuer-auth-refresh'
const DEFAULT_ACCESS_LIFETIME_MS = 15 * 60 * 1000
// Randomized 60-120s lead window spreads renewals across concurrent users to avoid thundering herds.
const PRE_REFRESH_LEAD_MS = 60 * 1000 + Math.floor(Math.random() * 60 * 1000)

const readSessionGeneration = (): string => {
    try {
        return localStorage.getItem(AUTH_SESSION_GENERATION_KEY) || '0'
    } catch {
        return '0'
    }
}

const bumpSessionGeneration = (): void => {
    try {
        const next = String(Number(localStorage.getItem(AUTH_SESSION_GENERATION_KEY) || '0') + 1)
        localStorage.setItem(AUTH_SESSION_GENERATION_KEY, next)
    } catch {
        // Ignore storage write failures in restricted browsing modes.
    }
}

interface AccessSessionRecord {
    expiresAt: number
    refreshAfter: number
}

const readAccessSession = (): AccessSessionRecord | null => {
    try {
        const raw = localStorage.getItem(AUTH_ACCESS_SESSION_KEY)
        if (raw) {
            const parsed = JSON.parse(raw) as Partial<AccessSessionRecord>
            const expiresAt = typeof parsed.expiresAt === 'number' && Number.isFinite(parsed.expiresAt) ? parsed.expiresAt : 0
            if (expiresAt > 0) {
                const candidateRefreshAfter =
                    typeof parsed.refreshAfter === 'number' && Number.isFinite(parsed.refreshAfter) && parsed.refreshAfter > 0
                        ? parsed.refreshAfter
                        : expiresAt - PRE_REFRESH_LEAD_MS
                // Clamp refreshAfter <= expiresAt so a malformed or skewed entry can never suppress refresh past expiry.
                return { expiresAt, refreshAfter: Math.min(candidateRefreshAfter, expiresAt) }
            }
        }
        // Fallback for sessions recorded before atomic storage was introduced.
        const legacyExpiresAt = Number(localStorage.getItem(LEGACY_AUTH_ACCESS_EXPIRES_AT_KEY) || '0') || 0
        if (legacyExpiresAt > 0) {
            return { expiresAt: legacyExpiresAt, refreshAfter: legacyExpiresAt - PRE_REFRESH_LEAD_MS }
        }
    } catch {
        // Ignore storage read/parse failures in restricted browsing modes.
    }
    return null
}

/** Record the non-sensitive access-cookie expiry and proportional pre-refresh threshold atomically. */
export const recordAccessSession = (accessExpiresAt?: number): void => {
    const hadSession = readAccessSession() !== null
    const now = Date.now()
    const expiresAt =
        typeof accessExpiresAt === 'number' && Number.isFinite(accessExpiresAt) && accessExpiresAt > now
            ? accessExpiresAt
            : now + DEFAULT_ACCESS_LIFETIME_MS
    // Cap lead time at 25% of the issued lifetime so short TTLs (e.g. 20s in testing) do not refresh on every click.
    const effectiveLeadMs = Math.min(PRE_REFRESH_LEAD_MS, Math.floor((expiresAt - now) * 0.25))
    const refreshAfter = expiresAt - effectiveLeadMs
    try {
        localStorage.setItem(AUTH_ACCESS_SESSION_KEY, JSON.stringify({ expiresAt, refreshAfter }))
        localStorage.removeItem(LEGACY_AUTH_ACCESS_EXPIRES_AT_KEY)
        localStorage.removeItem(LEGACY_AUTH_ACCESS_REFRESH_AFTER_KEY)
        if (!hadSession) {
            bumpSessionGeneration()
        }
    } catch {
        // Ignore storage write failures in restricted browsing modes.
    }
}

/** Remove the local access-session marker when the session ends. */
export const clearAccessSession = (): void => {
    try {
        localStorage.removeItem(AUTH_ACCESS_SESSION_KEY)
        localStorage.removeItem(LEGACY_AUTH_ACCESS_EXPIRES_AT_KEY)
        localStorage.removeItem(LEGACY_AUTH_ACCESS_REFRESH_AFTER_KEY)
        bumpSessionGeneration()
    } catch {
        // Ignore storage failures in restricted browsing modes.
    }
}

/** True when this browser holds an active login marker independent of the 5-minute user_info cache. */
export const hasAccessSession = (): boolean => readAccessSession() !== null

const shouldProactivelyRefresh = (): boolean => {
    const session = readAccessSession()
    if (!session) return false
    return Date.now() >= session.refreshAfter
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
                const postRefresh = (token: string) =>
                    axios.post<AxiosResponse<ApiResponse<{ accessToken?: string; accessExpiresAt?: number; userId: string }>>>(
                        refreshUrl,
                        {},
                        {
                            withCredentials: true,
                            // Keep a finite deadline so a stalled refresh cannot hold the cross-tab Web Lock forever.
                            timeout: 10000,
                            xsrfCookieName: '',
                            xsrfHeaderName: '',
                            headers: { [CSRF_HEADER_NAME]: token } as any,
                        }
                    )
                // Echo the double-submit CSRF token and recover once inside the lock on pre-handler CSRF 403.
                const csrfToken = await ensureCsrfToken()
                let response
                try {
                    response = await postRefresh(csrfToken)
                } catch (refreshPostError) {
                    if (!isCsrfTokenRejection(refreshPostError)) {
                        throw refreshPostError
                    }
                    response = await postRefresh(await recoverCsrfToken(csrfToken))
                }

                const responseData = (response as unknown as AxiosResponse<ApiResponse<{
                    accessToken?: string
                    accessExpiresAt?: number
                    userId: string
                }>>).data

                if (responseData.code !== '200') {
                    throw Object.assign(new Error(responseData.msg || responseData.message || '刷新token失败'), {
                        isAuthFailure: true,
                    })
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
        // Clear local session state only on confirmed auth failure; preserve valid sessions on CSRF/bootstrap errors.
        const confirmedAuthFailure = Boolean(error?.isAuthFailure) || error?.response?.status === 401
        if (confirmedAuthFailure) {
            clearCachedUserInfo()
            tokenManager.clearTokens()
            notifySessionExpired()

            if (redirectOnFailure) {
                redirectToLogin()
            }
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
            handleBannedUser((response.config as TaggedRequestConfig)?._sessionGeneration)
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
        // 仅在已封号时静默挂起，普通 AbortController 取消应正常 reject 以便调用方清理 loading 状态
        if (isBanned) {
            return new Promise(() => { })
        }
        if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
            return Promise.reject(error)
        }

        const originalRequest = error.config as TaggedRequestConfig | undefined

        // 优先处理封号状态：403 + code BANNED 或 403999
        const responseCode = String(error.response?.data?.code || '')
        if (error.response?.status === 403 && (responseCode === 'BANNED' || responseCode === '403999')) {
            // Bind ban handling to the session generation that originated this request.
            handleBannedUser(originalRequest?._sessionGeneration)

            // 返回一个永不 resolve 的 Promise，阻止重试和后续逻辑
            return new Promise(() => { })
        }

        // Recover once on confirmed pre-handler CSRF token mismatch (covers both protected and public writes).
        if (originalRequest && !originalRequest._csrfRetry && isStateChangingMethod(originalRequest.method) && isCsrfTokenRejection(error)) {
            const isPublicWrite = isPublicUrl(originalRequest.url || '')
            // Never replay a protected write across a cross-tab logout or account switch.
            if (!isPublicWrite && originalRequest._sessionGeneration && readSessionGeneration() !== originalRequest._sessionGeneration) {
                return Promise.reject(new Error('Session changed while request was in flight'))
            }
            originalRequest._csrfRetry = true
            try {
                originalRequest._csrfTokenOverride = await recoverCsrfToken(originalRequest._csrfTokenSent)
                return request(originalRequest)
            } catch (csrfError) {
                return Promise.reject(csrfError)
            }
        }

        // 检查是否是公共路径，如果是则不需要刷新token
        const requestUrl = originalRequest?.url || ''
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
            return Promise.reject(Object.assign(new Error(message), {
                status: error.response?.status,
                code: String(error.response?.data?.code || error.response?.status || ''),
                response: error.response,
                data: error.response?.data
            }))
        }

        // Retry once after refreshing when a protected endpoint returns HTTP 401.
        if (originalRequest && error.response?.status === 401 && !originalRequest._retry && !originalRequest._skipRefresh) {
            originalRequest._retry = true
            try {
                await refreshToken(originalRequest._requestStartedAt ?? Date.now(), { redirectOnFailure: !originalRequest._skipRedirect })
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
        return Promise.reject(Object.assign(new Error(message), {
            status: error.response?.status,
            code: String(error.response?.data?.code || error.response?.status || ''),
            response: error.response,
            data: error.response?.data
        }))
    }
)

export default request
// 导出为 api，方便使用
export const api = request

