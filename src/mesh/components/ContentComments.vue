<script setup lang="ts">
import { ref, watch } from 'vue'
import { usePagedComments } from '@/composables/usePagedComments'
import { createArticleComment, replyComment, deleteComment, type CommentItem } from '@/api/comment'
import { requireSession, meshUser } from '../session'
import { dateText, plainText } from '../api'
import { message } from 'ant-design-vue'
const emit=defineEmits<{changed:[]}>()
const props = defineProps<{ id: string; compact?: boolean; inline?: boolean }>(),
    draft = ref(''),
    replyTo = ref<CommentItem>(),
    busy = ref(false)
const { items, total, hasMore, loading, error, replies, reset, loadMore, loadReplies, toggleReplies, rootFor } = usePagedComments(() => props.id, true)
watch(() => [props.id,meshUser.value?.userId], () => {draft.value='';replyTo.value=undefined;reset()}, { immediate: true })
async function submit() {
    if (!requireSession() || busy.value || !draft.value.trim()) return
    const postId = props.id
    const target = replyTo.value
    const root = target ? rootFor(target) : undefined
    busy.value = true
    try {
        if (target)
            await replyComment({ parentId: target.callId || target.id!, contentMd: draft.value })
        else await createArticleComment({ postId, contentMd: draft.value })
        if (postId !== props.id) return
        draft.value = ''
        replyTo.value = undefined
        if (root && items.value.includes(root)) await loadReplies(root, true)
        else await reset()
        emit('changed')
    } catch (e) {
        message.error((e as Error).message)
    } finally {
        busy.value = false
    }
}
async function remove(item: CommentItem) {
    const postId = props.id
    try {
        await deleteComment(item.callId || item.id!)
        if (postId !== props.id) return
        replyTo.value = undefined
        await reset()
        emit('changed')
    } catch (e) {
        message.error((e as Error).message)
    }
}
</script>
<template>
    <section class="answers" :class="{'compact-comments':compact||inline,'inline-comments':inline}">
        <h3>评论 <span v-if="total">({{total}})</span></h3>
        <p v-if="error" class="error" role="alert">{{ error }} <button :disabled="loading" @click="loadMore">重试</button></p>
        <p v-if="!items.length && !loading && !error" class="muted comments-empty">{{compact?'☁ 暂无评论':'还没有评论，来说两句吧'}}</p>
        <article v-for="item in items" :key="item.callId" class="answer">
            <div class="post-byline">
                <strong>{{ item.nickname }}</strong
                ><small class="muted">{{ dateText(item.createdAt) }}</small>
            </div>
            <p class="review-content">{{ plainText(item.contentMd) }}</p>
            <div class="post-actions">
                <button @click="requireSession() && (replyTo = item)">回复</button
                ><a-popconfirm v-if="meshUser?.userId === item.userId" title="删除评论？" @confirm="remove(item)"
                    ><button>删除</button></a-popconfirm
                >
            </div>
            <button v-if="item.replyCount || replies[item.callId!]" :aria-expanded="!!replies[item.callId!]?.expanded" :disabled="replies[item.callId!]?.loading" @click="toggleReplies(item)">
                {{replies[item.callId!]?.expanded ? '收起回复' : `查看回复（${item.replyCount || 0}）`}}
            </button>
            <div v-if="replies[item.callId!]?.expanded">
            <div v-for="reply in item.replies" :key="reply.id" class="comment-reply">
                <strong>{{ reply.fromNickname }}</strong
                ><span class="muted"> 回复 {{ reply.toNickname }}</span>
                <p>{{ plainText(reply.contentMd) }}</p>
                <button @click="requireSession() && (replyTo = reply)">回复</button>
            </div>
            <p v-if="replies[item.callId!]?.error" class="error" role="alert">{{replies[item.callId!]?.error}} <button :disabled="replies[item.callId!]?.loading" @click="loadReplies(item)">重试</button></p>
            <p v-if="replies[item.callId!]?.loading" class="muted" role="status">正在加载回复…</p>
            <button v-else-if="replies[item.callId!]?.hasMore && !replies[item.callId!]?.error" @click="loadReplies(item)">加载更多回复</button>
            <p v-else-if="replies[item.callId!]?.loaded && !item.replies?.length" class="muted">暂无回复</p>
            </div>
        </article>
        <p v-if="loading" class="muted" role="status">正在加载评论…</p>
        <button v-else-if="hasMore && !error" @click="loadMore">加载更多评论</button>
        <form class="answer-form" @submit.prevent="submit">
            <span v-if="compact" class="avatar">{{meshUser?.nickname?.slice(0,1)||'?'}}</span>
            <p v-if="replyTo" class="muted">
                回复 {{ replyTo.nickname || replyTo.fromNickname }}
                <button type="button" @click="replyTo = undefined">取消</button>
            </p>
            <textarea
                v-model="draft"
                :rows="compact||inline?1:3"
                maxlength="5000"
                :placeholder="inline?'写下你的评论…':compact?'说点什么…':'写下你的评论…'"
                aria-label="评论内容"
                @focus="requireSession"
            /><button class="primary" :disabled="busy || !draft.trim()">{{busy?'发送中…':inline?'回复':compact?'发送':'发表评论'}}</button>
        </form>
    </section>
</template>
