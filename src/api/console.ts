import { API_BASE_URL } from '@/utils/config'
import type { ApiResponse } from '@/utils/config'
import { api } from '@/utils/request'

export async function getOnlineCount(): Promise<number> {
  try {
    const url = `${API_BASE_URL}/java/online/count`
    const response = await fetch(url, {
      method: 'GET',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json' }
    })
    const result: ApiResponse<{ onlineCount: number }> = await response.json()
    if (result.code === '200' && result.data) {
      return result.data.onlineCount
    }
    return 0
  } catch (error) {
    console.error('Failed to fetch online count:', error)
    return 0
  }
}

export async function getUserCount(): Promise<number> {
  try {
    const count = await api.get<number>('/java/console/user/count')
    return count || 0
  } catch {
    return 0
  }
}

export async function getPostCount(): Promise<number> {
  try {
    const count = await api.get<number>('/java/console/post/count')
    return count || 0
  } catch {
    return 0
  }
}

export async function getCommentCount(): Promise<number> {
  try {
    const count = await api.get<number>('/java/console/comment/count')
    return count || 0
  } catch {
    return 0
  }
}

export interface PageResult<T> {
  records: T[]
  total: number
  page: number
  size: number
  pages: number
}

export interface MeshPageResult<T> {
  records: T[]
  total: number
  current: number
  size: number
  pages: number
}

export interface UserInfo {
  userId: string
  username: string
  nickname: string
  email: string | null
  usertype: number
  status: number
  statusDesc: string
  muteEndTime: string | null
  banEndTime: string | null
  createdAt: string
}

export async function getUserList(params?: {
  page?: number
  size?: number
  email?: string
  nickname?: string
}): Promise<PageResult<UserInfo>> {
  const query = new URLSearchParams()
  if (params?.page) query.append('page', String(params.page))
  if (params?.size) query.append('size', String(params.size))
  if (params?.email) query.append('email', params.email)
  if (params?.nickname) query.append('nickname', params.nickname)
  const queryStr = query.toString()
  return await api.get<PageResult<UserInfo>>(`/java/console/user/list${queryStr ? '?' + queryStr : ''}`)
}

export async function getAllUserList(params?: {
  page?: number
  size?: number
  email?: string
  nickname?: string
  status?: number | null
  usertype?: number | null
}): Promise<PageResult<UserInfo>> {
  const query = new URLSearchParams()
  if (params?.page) query.append('page', String(params.page))
  if (params?.size) query.append('size', String(params.size))
  if (params?.email) query.append('email', params.email)
  if (params?.nickname) query.append('nickname', params.nickname)
  if (params?.status !== undefined && params?.status !== null) query.append('status', String(params.status))
  if (params?.usertype !== undefined && params?.usertype !== null) query.append('usertype', String(params.usertype))
  const queryStr = query.toString()
  return await api.get<PageResult<UserInfo>>(`/java/console/user/all-list${queryStr ? '?' + queryStr : ''}`)
}

export async function updateUserType(userId: string, usertype: number): Promise<string> {
  return await api.post<string>(`/java/console/user/update-usertype?userId=${encodeURIComponent(userId)}&usertype=${usertype}`)
}

export async function muteUser(userId: string, days: number): Promise<string> {
  return await api.post<string>(`/java/console/user/mute?userId=${encodeURIComponent(userId)}&days=${days}`)
}

export async function banUser(userId: string, days: number): Promise<string> {
  return await api.post<string>(`/java/console/user/ban?userId=${encodeURIComponent(userId)}&days=${days}`)
}

export async function unmuteUser(userId: string): Promise<string> {
  return await api.post<string>(`/java/console/user/unmute?userId=${encodeURIComponent(userId)}`)
}

export async function unbanUser(userId: string): Promise<string> {
  return await api.post<string>(`/java/console/user/unban?userId=${encodeURIComponent(userId)}`)
}

export interface ReportInfo {
  id: string | number
  reporterId: string
  reporterUsername: string
  reporterNickname: string
  createTime: string
  targetId: string
  targetType: string
  targetKind?: string | null
  targetPreview?: string | null
  targetUserId: string
  targetUsername: string
  targetNickname: string
  reason: string
  reasonDetail: string | null
  images: string[] | string | null
  status: number
  handlerId: string | null
  handlerNickname?: string | null
  handleTime: string | null
  handleNote: string | null
}

export async function getReportCount(): Promise<number> {
  try {
    return (await api.get<number>('/java/console/report/count')) || 0
  } catch {
    return 0
  }
}

export async function getPendingReportCount(): Promise<number> {
  try {
    return (await api.get<number>('/java/console/report/pending-count')) || 0
  } catch {
    return 0
  }
}

export async function getPendingReports(params?: {
  page?: number
  size?: number
}): Promise<PageResult<ReportInfo>> {
  const query = new URLSearchParams()
  if (params?.page) query.append('page', String(params.page))
  if (params?.size) query.append('size', String(params.size))
  const queryStr = query.toString()
  return await api.get<PageResult<ReportInfo>>(`/java/console/report/pending-list${queryStr ? '?' + queryStr : ''}`)
}

export async function getReportList(params?: {
  page?: number
  size?: number
  status?: number | null
  targetType?: string | null
}): Promise<PageResult<ReportInfo>> {
  const query = new URLSearchParams()
  if (params?.page) query.append('page', String(params.page))
  if (params?.size) query.append('size', String(params.size))
  if (params?.status !== undefined && params?.status !== null) query.append('status', String(params.status))
  if (params?.targetType) query.append('targetType', params.targetType)
  const queryStr = query.toString()
  return await api.get<PageResult<ReportInfo>>(`/java/console/report/list${queryStr ? '?' + queryStr : ''}`)
}

export async function handleReport(data: {
  reportId: string
  status: number
  handleNote: string
  hideTarget?: boolean
  muteDays?: number | null
}): Promise<string> {
  return await api.post<string>('/java/console/report/handle', data)
}

export interface AppealInfo {
  id: string | number
  postId: string | number
  userId: string
  userNickname?: string | null
  postTitle?: string | null
  postKind?: string | null
  postStatus?: number | null
  reason: string
  status: number
  adminReply: string | null
  handleTime: string | null
  createTime: string
}

export async function getAppealCount(): Promise<number> {
  try {
    return (await api.get<number>('/java/console/appeal/count')) || 0
  } catch {
    return 0
  }
}

export async function getPendingAppealCount(): Promise<number> {
  try {
    return (await api.get<number>('/java/console/appeal/pending-count')) || 0
  } catch {
    return 0
  }
}

export async function getPendingAppeals(): Promise<AppealInfo[]> {
  try {
    return (await api.get<AppealInfo[]>('/java/console/appeal/pending-list')) || []
  } catch {
    return []
  }
}

export async function getAppealList(params?: {
  page?: number
  size?: number
  status?: number | null
}): Promise<PageResult<AppealInfo>> {
  const query = new URLSearchParams()
  if (params?.page) query.append('page', String(params.page))
  if (params?.size) query.append('size', String(params.size))
  if (params?.status !== undefined && params?.status !== null) query.append('status', String(params.status))
  const queryStr = query.toString()
  return await api.get<PageResult<AppealInfo>>(`/java/console/appeal/list${queryStr ? '?' + queryStr : ''}`)
}

export async function handleAppeal(data: {
  appealId: string
  pass: boolean
  reply: string
}): Promise<string> {
  return await api.post<string>('/java/console/appeal/audit', data)
}

export interface TrendPoint {
  date: string
  posts: number
  users: number
}

export interface DistributionItem {
  kind: string
  count: number
}

export interface AuditLogItem {
  id: string
  actorId: string
  actorNickname: string | null
  targetType: string
  targetId: string
  previousStatus: number
  newStatus: number
  reason: string
  createdAt: string
}

export interface AdminOverview {
  pendingModeration: number
  pendingReports: number
  pendingAppeals: number
  mutedUsers: number
  bannedUsers: number
  trends: TrendPoint[]
  distribution: DistributionItem[]
  recentAudits: AuditLogItem[]
}

export async function getAdminOverview(days: 7 | 30 = 7): Promise<AdminOverview> {
  return await api.get<AdminOverview>(`/java/console/mesh/overview?days=${days}`)
}

export interface ModerationQueueItem {
  postId: string
  title: string
  kind: string | null
  authorId: string
  authorNickname: string | null
  postStatus: number
  contentVersion: number
  reviewStatus: string
  reason: string | null
  lastError: string | null
  attempts: number | null
  createdAt: string
  updatedAt: string
}

export async function getModerationQueue(params?: {
  state?: string
  keyword?: string
  current?: number
  size?: number
}): Promise<MeshPageResult<ModerationQueueItem>> {
  const query = new URLSearchParams()
  if (params?.state) query.append('state', params.state)
  if (params?.keyword) query.append('keyword', params.keyword)
  if (params?.current) query.append('current', String(params.current))
  if (params?.size) query.append('size', String(params.size))
  const queryStr = query.toString()
  return await api.get<MeshPageResult<ModerationQueueItem>>(`/java/console/mesh/moderation/queue${queryStr ? '?' + queryStr : ''}`)
}

export interface AdminContentItem {
  id: string
  title: string
  status: number
  createdAt?: string
  kind?: string | null
  code?: string
  level?: string
  subject?: string
  pinned?: boolean
  category?: string
  content?: string
}

export async function getAdminContentList(params: {
  kind: string
  keyword?: string
  status?: number | null
  current?: number
  size?: number
}): Promise<MeshPageResult<AdminContentItem>> {
  const query = new URLSearchParams()
  query.append('kind', params.kind)
  if (params.keyword) query.append('keyword', params.keyword)
  if (params.status !== undefined && params.status !== null) query.append('status', String(params.status))
  if (params.current) query.append('current', String(params.current))
  if (params.size) query.append('size', String(params.size))
  return await api.get<MeshPageResult<AdminContentItem>>(`/java/console/mesh/content?${query.toString()}`)
}

export async function updateAdminContentStatus(data: {
  kind: string
  id: string
  status: number
  reason: string
}): Promise<void> {
  await api.post('/java/console/mesh/content/status', data)
}

export async function createAdminCourse(data: {
  code: string
  name: string
  subtitle: string
  description: string
  level: string
  subject: string
  credits: number
}): Promise<string> {
  return await api.post<string>('/java/console/mesh/courses', data)
}

export async function createAdminAnnouncement(data: {
  title: string
  content: string
  pinned: boolean
  category: string
}): Promise<string> {
  return await api.post<string>('/java/console/mesh/announcements', data)
}

export async function updateAdminAnnouncement(id: string, data: {
  title: string
  content: string
  pinned: boolean
  category: string
}): Promise<void> {
  await api.post(`/java/console/mesh/announcements/${encodeURIComponent(id)}`, data)
}

export async function getAuditLogs(params?: {
  targetType?: string
  current?: number
  size?: number
}): Promise<MeshPageResult<AuditLogItem>> {
  const query = new URLSearchParams()
  if (params?.targetType) query.append('targetType', params.targetType)
  if (params?.current) query.append('current', String(params.current))
  if (params?.size) query.append('size', String(params.size))
  const queryStr = query.toString()
  return await api.get<MeshPageResult<AuditLogItem>>(`/java/console/mesh/audits${queryStr ? '?' + queryStr : ''}`)
}

export function resolvePostDetailPath(postId: string | number, kind?: string | null): string {
  const id = String(postId)
  switch (kind) {
    case 'qa': return `/question/${id}`
    case 'job': return `/jobs/${id}`
    case 'life': return `/life/${id}`
    case 'market': return `/marketplace/${id}`
    case 'rental': return `/rental/${id}`
    default: return `/moderation/${id}`
  }
}

export function formatAdminTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}
