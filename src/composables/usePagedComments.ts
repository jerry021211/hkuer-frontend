import { ref } from 'vue'
import { getCommentPage, getReplyPage, type CommentItem } from '../api/comment'

interface ReplyState {
    cursor?: string
    hasMore: boolean
    loading: boolean
    loaded: boolean
    expanded: boolean
    error: string
}

export function usePagedComments(getPostId: () => number | string | undefined, publicAccess = false) {
    const items = ref<CommentItem[]>([])
    const total = ref(0)
    const hasMore = ref(false)
    const loading = ref(false)
    const error = ref('')
    const replies = ref<Record<number, ReplyState>>({})
    let cursor: string | undefined
    let generation = 0

    async function loadMore() {
        const postId = getPostId()
        if (postId === undefined || loading.value) return
        const stamp = generation
        loading.value = true
        error.value = ''
        try {
            const page = await getCommentPage(postId, cursor, publicAccess)
            if (stamp !== generation || postId !== getPostId()) return
            const ids = new Set(items.value.map(item => item.callId))
            items.value.push(...page.records.filter(item => !ids.has(item.callId)))
            total.value = page.total
            cursor = page.nextCursor || undefined
            hasMore.value = page.hasMore
        } catch (e) {
            if (stamp === generation && postId === getPostId()) error.value = (e as Error).message
        } finally {
            if (stamp === generation && postId === getPostId()) loading.value = false
        }
    }

    async function reset() {
        generation++
        items.value = []
        replies.value = {}
        total.value = 0
        cursor = undefined
        hasMore.value = false
        loading.value = false
        error.value = ''
        await loadMore()
    }

    async function loadReplies(root: CommentItem, refresh = false) {
        const postId = getPostId()
        const rootId = root.callId
        if (postId === undefined || rootId === undefined) return
        if (refresh || !replies.value[rootId]) {
            replies.value[rootId] = { hasMore: true, loading: false, loaded: false, expanded: true, error: '' }
            root.replies = []
        }
        const state = replies.value[rootId]!
        state.expanded = true
        if (state.loading || !state.hasMore) return
        const stamp = generation
        state.loading = true
        state.error = ''
        try {
            const page = await getReplyPage(postId, rootId, state.cursor, publicAccess)
            if (stamp !== generation || postId !== getPostId() || replies.value[rootId] !== state) return
            const ids = new Set((root.replies || []).map(reply => reply.id))
            root.replies = [...(root.replies || []), ...page.records.filter(reply => !ids.has(reply.id))]
            root.replyCount = page.total
            state.cursor = page.nextCursor || undefined
            state.hasMore = page.hasMore
            state.loaded = true
        } catch (e) {
            if (stamp === generation && postId === getPostId() && replies.value[rootId] === state) state.error = (e as Error).message
        } finally {
            state.loading = false
        }
    }

    async function toggleReplies(root: CommentItem) {
        const state = replies.value[root.callId!]
        if (state?.loaded) state.expanded = !state.expanded
        else await loadReplies(root)
    }

    function rootFor(item: CommentItem) {
        return items.value.find(root => root.callId === item.callId && item.callId !== undefined
            || root.replies?.some(reply => reply.id === item.id && item.id !== undefined))
    }

    return { items, total, hasMore, loading, error, replies, reset, loadMore, loadReplies, toggleReplies, rootFor }
}
