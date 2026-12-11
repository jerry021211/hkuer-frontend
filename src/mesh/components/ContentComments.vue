<script setup lang="ts">
import { ref, watch } from 'vue'
import { usePagedComments } from '@/composables/usePagedComments'
import { createArticleComment, replyComment, deleteComment, type CommentItem } from '@/api/comment'
import { requireSession, meshUser } from '../session'
import { dateText, plainText } from '../api'
import { HlAvatar, HlButton, HlCard, HlConfirm, HlSkeleton, HlState, HlTextarea, toast } from '@/design'
const emit=defineEmits<{changed:[]}>()
const props = defineProps<{ id: string; compact?: boolean; inline?: boolean }>(),
    draft = ref(''),
    replyTo = ref<CommentItem>(),
    busy = ref(false)
const deleting = ref<CommentItem>()
const deleteBusy = ref(false)
const { items, total, hasMore, loading, error, replies, reset, loadMore, loadReplies, toggleReplies, rootFor } = usePagedComments(() => props.id, true)
watch(() => [props.id,meshUser.value?.userId], () => {draft.value = ''; replyTo.value = undefined; deleting.value = undefined; reset()}, { immediate: true })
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
        toast.error((e as Error).message)
    } finally {
        busy.value = false
    }
}
async function remove() {
    const item = deleting.value
    if (!item || deleteBusy.value) return
    deleteBusy.value = true
    const postId = props.id
    try {
        await deleteComment(item.callId || item.id!)
        deleting.value = undefined
        if (postId !== props.id) return
        replyTo.value = undefined
        await reset()
        emit('changed')
    } catch (e) {
        toast.error((e as Error).message)
    } finally { deleteBusy.value = false }
}
</script>
<template>
    <section class="threads" :class="{ dense: compact || inline, embedded: inline }" aria-label="评论">
        <h3>评论 <small v-if="total" class="hl-mono">{{ total }}</small></h3>
        <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="loadMore" />
        <p v-if="!items.length && !loading && !error && (compact || inline)" class="note">暂无评论</p>
        <HlState v-else-if="!items.length && !loading && !error" title="还没有评论" description="来说说你的想法吧" />
        <HlCard v-for="item in items" :key="item.callId" variant="bubble" class="thread">
            <header class="byline">
                <HlAvatar :size="32" :name="item.nickname || item.fromNickname" />
                <strong>{{ item.nickname || item.fromNickname }}</strong><time :datetime="item.createdAt">{{ dateText(item.createdAt) }}</time>
            </header>
            <p class="copy">{{ plainText(item.contentMd) }}</p>
            <div class="controls">
                <HlButton size="sm" variant="ghost" @click="requireSession() && (replyTo = item)">回复</HlButton>
                <HlButton v-if="meshUser && meshUser.userId === item.userId" size="sm" variant="ghost" @click="deleting = item">删除</HlButton>
                <HlButton v-if="item.replyCount || replies[item.callId!]" size="sm" :aria-expanded="!!replies[item.callId!]?.expanded"
                    :disabled="replies[item.callId!]?.loading" @click="toggleReplies(item)">
                    {{ replies[item.callId!]?.expanded ? '收起回复' : '查看回复（' + (item.replyCount || 0) + '）' }}
                </HlButton>
            </div>
            <div v-if="replies[item.callId!]?.expanded" class="nested">
                <HlCard v-for="reply in item.replies" :key="reply.id" class="reply">
                    <header class="byline"><HlAvatar :size="24" :name="reply.fromNickname" /><strong>{{ reply.fromNickname }}</strong>
                        <span class="note">回复 {{ reply.toNickname }}</span></header>
                    <p class="copy">{{ plainText(reply.contentMd) }}</p>
                    <HlButton size="sm" variant="ghost" @click="requireSession() && (replyTo = reply)">回复</HlButton>
                </HlCard>
                <HlState v-if="replies[item.callId!]?.error" kind="error" :description="replies[item.callId!]?.error" action-label="重试" @action="loadReplies(item)" />
                <p v-if="replies[item.callId!]?.loading" class="note" role="status">正在加载回复…</p>
                <HlButton v-else-if="replies[item.callId!]?.hasMore && !replies[item.callId!]?.error" size="sm" @click="loadReplies(item)">加载更多回复</HlButton>
                <p v-else-if="replies[item.callId!]?.loaded && !item.replies?.length" class="note">暂无回复</p>
            </div>
        </HlCard>
        <div v-if="loading" role="status" aria-label="正在加载评论"><HlSkeleton height="3rem" /></div>
        <HlButton v-else-if="hasMore && !error" size="sm" @click="loadMore">加载更多评论</HlButton>
        <form class="entry" @submit.prevent="submit">
            <div v-if="replyTo" class="controls">
                回复 {{ replyTo.nickname || replyTo.fromNickname }}
                <HlButton size="sm" variant="ghost" @click="replyTo = undefined">取消</HlButton>
            </div>
            <HlTextarea v-model="draft" :rows="compact || inline ? 1 : 3" :maxlength="5000"
                :placeholder="compact ? '说点什么…' : '写下你的评论…'" aria-label="评论内容" @focus="requireSession" />
            <div class="controls">
                <HlAvatar v-if="compact" :name="meshUser?.nickname" :src="meshUser?.avatar" :size="32" />
                <HlButton size="sm" variant="primary" type="submit" :loading="busy" :disabled="!draft.trim()">
                    {{ inline ? '回复' : compact ? '发送' : '发表评论' }}
                </HlButton>
            </div>
        </form>
        <HlConfirm :open="!!deleting" title="删除评论" message="确定删除这条评论？" danger confirm-label="删除"
            :loading="deleteBusy" @confirm="remove" @cancel="deleting = undefined" />
    </section>
</template>
<style scoped>
.threads, .entry, .nested { display: grid; min-width: 0; gap: var(--hl-space-3); }
.threads { overflow-wrap: anywhere; }
.threads h3, .note { margin: 0; }
.threads h3 { font-size: var(--hl-text-lg); }
.byline, .controls { display: flex; flex-wrap: wrap; align-items: center; gap: var(--hl-space-2); }
.byline time, .note, .threads h3 small { color: var(--hl-ink-3); font-size: var(--hl-text-sm); }
.byline time { margin-inline-start: auto; }
.copy { white-space: pre-wrap; margin: var(--hl-space-2) 0; }
.nested { border-inline-start: var(--hl-sticker-border); margin-top: var(--hl-space-2); padding-inline-start: var(--hl-space-3); }
.reply { background: var(--hl-surface-sunken); }
.dense { gap: var(--hl-space-2); }
.dense .thread, .dense .reply { padding: var(--hl-space-3); }
.dense textarea { min-height: 44px; }
.embedded { padding-top: var(--hl-space-3); border-top: var(--hl-card-border); }
.entry > .controls:last-child { justify-content: flex-end; }
</style>
