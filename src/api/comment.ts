import { api } from '@/utils/request'

// 一级评论（回复帖子）
export interface CreateArticleCommentRequest {
    postId: number | string
    contentMd: string
}

// 回复评论
export interface ReplyCommentRequest {
    parentId: number | string
    contentMd: string
}

// 评论项（层级结构）
export interface CommentItem {
    callId?: number  // 一级评论的 id
    id?: number  // 回复评论的 id
    postId: number
    userId?: string
    fromUserId?: string
    fromNickname: string
    toUserId?: string
    toNickname?: string
    nickname?: string
    contentMd: string
    createdAt: string
    replyCount?: number
    replies?: CommentItem[]
    children?: CommentItem[]
}

export interface CommentPage {
    records: CommentItem[]
    total: number
    nextCursor: string | null
    hasMore: boolean
}

export async function getCommentPage(postId: number | string, cursor?: string, publicAccess = false): Promise<CommentPage> {
    const params = new URLSearchParams({ size: '20' })
    if (cursor) params.set('cursor', cursor)
    if (!publicAccess) params.set('postId', String(postId))
    const path = publicAccess ? `/java/mesh/public/content/${postId}/comments` : '/java/comment/page'
    return api.get<CommentPage>(`${path}?${params}`)
}

export async function getReplyPage(postId: number | string, rootId: number, cursor?: string, publicAccess = false): Promise<CommentPage> {
    const params = new URLSearchParams({ size: '10' })
    if (cursor) params.set('cursor', cursor)
    if (!publicAccess) {
        params.set('postId', String(postId))
        params.set('rootId', String(rootId))
    }
    const path = publicAccess ? `/java/mesh/public/content/${postId}/comments/${rootId}/replies` : '/java/comment/replies'
    return api.get<CommentPage>(`${path}?${params}`)
}

// 创建一级评论（回复帖子）
export async function createArticleComment(payload: CreateArticleCommentRequest): Promise<void> {
    await api.post<void>('/java/comment/article', {
        postId: String(payload.postId),
        contentMd: payload.contentMd
    })
}

// 回复评论
export async function replyComment(payload: ReplyCommentRequest): Promise<void> {
    await api.post<void>('/java/comment/reply', {
        parentId: String(payload.parentId),
        contentMd: payload.contentMd
    })
}

// 获取评论列表
export async function getCommentList(postId: number | string): Promise<CommentItem[]> {
    return await api.get<CommentItem[]>(`/java/comment/list?postId=${postId}`)
}

// 删除评论
export async function deleteComment(commentId: number | string): Promise<void> {
    await api.post<void>(`/java/comment/delete?targetId=${commentId}`)
}

// 用户评论列表项（接口返回的数据结构）
export interface UserCommentItem {
    postId: number
    content: string
    createdAt: string
}

// 用户评论列表响应
export interface UserCommentPageResponse {
    list: UserCommentItem[]
    total: number
    pageNo: number
    pageSize: number
}

// 获取用户评论列表
export async function getUserComments(
    current: number = 1,
    size: number = 10,
    keyword?: string
): Promise<UserCommentPageResponse> {
    const params = new URLSearchParams({
        pageNo: String(current),
        pageSize: String(size)
    })
    if (keyword) {
        params.append('keyword', keyword)
    }
    return await api.get<UserCommentPageResponse>(`/java/comment/by-user?${params.toString()}`)
}
