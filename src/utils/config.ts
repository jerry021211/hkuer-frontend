// API 基础配置
// 开发环境通过 Vite 代理转发 /java，生产环境由 Nginx 在同源域名（hkuloop.com）下转发 /java
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''
// 响应数据结构
export interface ApiResponse<T = any> {
    code: string
    msg?: string
    data: T
    message?: string
}

// Login and refresh response payload.
// Tokens are delivered via HttpOnly cookies by default, so token fields are omitted from JSON bodies.
export interface LoginResponse {
    accessToken?: string
    refreshToken?: string
    tokenType?: string
    accessExpiresAt?: number
    userId: string
    username: string
    nickname: string
}

// Token 存储键名
export const TOKEN_KEYS = {
    ACCESS_TOKEN: 'accessToken',
    REFRESH_TOKEN: 'refreshToken',
    TOKEN_TYPE: 'tokenType',
    USER_ID: 'userId',
    USERNAME: 'username',
    NICKNAME: 'nickname'
} as const

