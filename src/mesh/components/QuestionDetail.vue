<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
    HlAvatar, HlButton, HlCard, HlCheckbox, HlChip, HlConfirm, HlField, HlIcon,
    HlSheet, HlSkeleton, HlState, HlTextarea, toast
} from '@/design'
import { contentApi, dateText, type MeshPost, type MeshAnswer } from '../api'
import { sanitizeHtml } from '@/utils/sanitize'
import { requireSession, meshUser } from '../session'
import ContentManagement from './ContentManagement.vue'
import ReportAction from './ReportAction.vue'
import ContentComments from './ContentComments.vue'
import DiscoveryDetail from './DiscoveryDetail.vue'

const props = defineProps<{ id: string; modal?: boolean }>()
const router = useRouter()
const post = ref<MeshPost>()
const answers = ref<MeshAnswer[]>([])
const draft = ref('')
const anonymous = ref(false)
const busy = ref(false)
const error = ref('')
const editing = ref<MeshAnswer>()
const editDraft = ref('')
const editAnonymous = ref(false)
const editBusy = ref(false)
const editError = ref('')
const deleting = ref<MeshAnswer>()
const answerBusy = ref('')

const actions = {
    same: { field: 'same', count: 'sameCount', icon: 'pin', label: '同问' },
    like: { field: 'liked', count: 'likeCount', icon: 'heart', label: '点赞' },
    dislike: { field: 'disliked', count: null, icon: 'dislike', label: '不赞同' },
    favorite: { field: 'favorited', count: 'favoriteCount', icon: 'bookmark', label: '收藏' },
    watch: { field: 'watching', count: null, icon: 'bell', label: '蹲帖' }
} as const
type Action = keyof typeof actions
const actionBusy = ref(false)
let sequence = 0
async function load() {
    const stamp = ++sequence
    error.value = ''
    try {
        const [p, a] = await Promise.all([contentApi.detail(props.id), contentApi.answers(props.id)])
        if (stamp === sequence) { post.value = p; answers.value = a }
    } catch (e) {
        if (stamp === sequence) error.value = (e as Error).message
    }
}
watch(() => [props.id, meshUser.value?.userId], () => {
    post.value = undefined
    answers.value = []
    draft.value = ''
    anonymous.value = false
    editing.value = undefined
    deleting.value = undefined
    void load()
}, { immediate: true })
async function questionAction(kind: Action) {
    const p = post.value
    if (!p || p.status !== 1 || actionBusy.value || !requireSession()) return
    const { field, count } = actions[kind]
    const previous = Boolean(p[field])
    const oldCount = count ? p[count] || 0 : 0
    const next = !previous
    p[field] = next
    if (count) p[count] = Math.max(0, oldCount + (next ? 1 : -1))
    actionBusy.value = true
    try {
        if (kind === 'like') await contentApi.like(p.id, next)
        else if (kind === 'favorite') await contentApi.favorite(p.id, next)
        else await contentApi.interaction(p.id, kind, next)
        await load()
    } catch (e) {
        p[field] = previous
        if (count) p[count] = oldCount
        toast.error((e as Error).message)
    } finally { actionBusy.value = false }
}
async function submit() {
    if (!requireSession() || busy.value || !draft.value.trim() || post.value?.status !== 1) return
    busy.value = true
    try {
        await contentApi.answer(props.id, draft.value, anonymous.value)
        draft.value = ''
        await load()
        toast.success('回答已发布')
    } catch (e) { toast.error((e as Error).message) }
    finally { busy.value = false }
}
function edit(answer: MeshAnswer) {
    editing.value = answer
    editDraft.value = answer.content
    editAnonymous.value = !!answer.anonymous
    editError.value = ''
}
async function saveAnswer() {
    if (!editing.value || editBusy.value || !editDraft.value.trim()) return
    editBusy.value = true
    editError.value = ''
    try {
        await contentApi.updateAnswer(editing.value.id, editDraft.value, editAnonymous.value)
        editing.value = undefined
        await load()
        toast.success('回答已更新')
    } catch (e) { editError.value = (e as Error).message }
    finally { editBusy.value = false }
}
async function act(answer: MeshAnswer, kind: 'like' | 'accept' | 'delete') {
    if (answerBusy.value || !requireSession()) return
    answerBusy.value = answer.id
    const previous = !!answer.liked
    const oldCount = answer.likeCount || 0
    if (kind === 'like') {
        answer.liked = !previous
        answer.likeCount = Math.max(0, oldCount + (previous ? -1 : 1))
    }
    try {
        await contentApi.answerAction(answer.id, kind, kind === 'like' ? !previous : !answer.accepted)
        if (kind === 'delete') deleting.value = undefined
        await load()
    } catch (e) {
        if (kind === 'like') { answer.liked = previous; answer.likeCount = oldCount }
        toast.error((e as Error).message)
    } finally { answerBusy.value = '' }
}
</script>
<template>
    <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="load" />
    <HlSkeleton v-else-if="!post" height="12rem" />
    <DiscoveryDetail v-else-if="post.kind === 'job' || post.kind === 'life'" :id="post.id" />
    <div v-else class="reading" data-line="qa">
        <HlCard line="qa" variant="tile" class="question">
            <HlChip line="qa" variant="minibus">问答</HlChip>
            <h1 class="hl-display">{{ post.title }}</h1>
            <div v-if="post.tags?.length" class="row tags">
                <RouterLink v-for="tag in post.tags" :key="tag" :to="'/tag/' + encodeURIComponent(tag)"><HlChip line="qa" variant="soft" interactive>#{{ tag }}</HlChip></RouterLink>
            </div>
            <HlButton v-if="post.locked" size="sm" variant="secondary" @click="requireSession">登录后查看完整内容与回答</HlButton>
            <div v-else-if="post.content" class="prose" v-html="sanitizeHtml(post.content)" />
        </HlCard>
        <aside>
            <HlCard variant="tile" class="author">
                <div class="row"><HlAvatar :name="post.authorName" :src="post.authorAvatar" :size="40" />
                    <RouterLink v-if="post.authorId" :to="'/u/' + post.authorId"><strong>{{ post.authorName }}</strong></RouterLink>
                    <strong v-else>{{ post.authorName }}</strong>
                </div>
                <time :datetime="post.createdAt">{{ dateText(post.createdAt) }}</time>
                <div class="stats hl-mono">{{ post.viewCount || 0 }} 次浏览 · {{ answers.length }} 条回答</div>
                <div class="row actions">
                    <HlButton v-for="(item, kind) in actions" :key="kind" size="sm"
                        variant="ghost"
                        :aria-pressed="!!post[item.field]" :disabled="actionBusy || post.status !== 1"
                        @click="questionAction(kind)">
                        <HlIcon :name="item.icon" :size="16" />{{ kind === 'watch' && post.watching ? '已蹲帖' : item.label }} {{ item.count ? post[item.count] || 0 : '' }}
                    </HlButton>
                </div>
                <ContentManagement v-if="post.own" :id="post.id" :status="post.status" @changed="router.push('/home')" />
            </HlCard>
        </aside>
        <div class="discussion">
            <ContentComments v-if="post.kind !== 'qa' && post.status === 1" :id="post.id" />
            <template v-if="post.kind === 'qa'">
                <HlCard>
                    <form class="editor" @submit.prevent="submit">
                        <HlField label="写下你的回答" for-id="answer-draft">
                            <HlTextarea id="answer-draft" v-model="draft" :maxlength="10000" :rows="4" placeholder="分享你的见解…" @focus="requireSession" />
                        </HlField>
                        <div class="row compose-actions"><HlCheckbox v-model="anonymous" label="匿名回答" />
                            <HlButton type="submit" variant="primary" :loading="busy" :disabled="post.status !== 1 || !draft.trim()">提交回答</HlButton></div>
                    </form>
                </HlCard>
                <h2 class="hl-display">回答 <small class="hl-mono">{{ answers.length }}</small></h2>
                <p v-if="!answers.length">{{ post.locked ? '登录后参与讨论' : '暂无回答，欢迎分享经验' }}</p>
                <div v-if="answers.length" class="answers">
                    <article v-for="answer in answers" :key="answer.id" class="answer-card">
                        <div class="row">
                            <HlAvatar :name="answer.authorName" :src="answer.authorAvatar" :size="32" /><strong>{{ answer.authorName }}</strong>
                            <time :datetime="answer.createdAt">{{ dateText(answer.createdAt) }}</time>
                            <HlChip v-if="answer.accepted" line="qa" active class="accepted"><HlIcon name="check" :size="16" />已采纳</HlChip>
                        </div>
                        <div class="prose" v-html="sanitizeHtml(answer.content)" />
                        <div class="row actions">
                            <HlButton size="sm" variant="ghost" :aria-pressed="!!answer.liked" :disabled="!!answerBusy"
                                @click="act(answer, 'like')">
                                <HlIcon name="heart" :size="16" />赞 {{ answer.likeCount || 0 }}
                            </HlButton>
                            <HlButton v-if="post.own" size="sm" variant="ghost" :disabled="!!answerBusy" @click="act(answer, 'accept')">{{ answer.accepted ? '取消采纳' : '采纳回答' }}</HlButton>
                            <template v-if="answer.own">
                                <HlButton size="sm" variant="ghost" @click="edit(answer)">编辑</HlButton>
                                <HlButton size="sm" variant="ghost" :disabled="!!answerBusy" @click="deleting = answer">删除</HlButton>
                            </template>
                            <ReportAction v-else :id="answer.id" type="ANSWER" />
                        </div>
                    </article>
                </div>
            </template>
        </div>
        <HlConfirm :open="!!deleting" title="删除回答" message="确定删除这条回答？" danger confirm-label="删除"
            :loading="!!answerBusy" @confirm="deleting && act(deleting, 'delete')" @cancel="deleting = undefined" />
        <HlSheet :open="!!editing" title="编辑回答" :closable="!editBusy" @close="editing = undefined">
            <form class="editor" @submit.prevent="saveAnswer">
                <HlField label="回答内容" for-id="answer-edit"><HlTextarea id="answer-edit" v-model="editDraft" :maxlength="10000" :rows="6" required /></HlField>
                <HlCheckbox v-model="editAnonymous" label="匿名回答" />
                <p v-if="editError" role="alert">{{ editError }}</p>
                <HlButton type="submit" variant="primary" :loading="editBusy" :disabled="!editDraft.trim()">保存修改</HlButton>
            </form>
        </HlSheet>
    </div>
</template>
<style scoped>
.reading, .discussion, .author, .editor { display: grid; gap: var(--hl-space-4); min-width: 0; }
.reading { max-width: 1044px; margin-inline: auto; text-align: left; align-items: start; overflow-wrap: anywhere; }
.question { min-width: 0; }
.question h1 { font-size: 24px; font-weight: 600; line-height: 1.4; margin: var(--hl-space-3) 0; }
.discussion h2, .discussion > p { margin: 0; }
.row { display: flex; align-items: center; flex-wrap: wrap; gap: var(--hl-space-2); }
.tags a, .author a { display: inline-flex; align-items: center; min-height: 44px; }
.reading time, .stats, .discussion small { font-size: var(--hl-text-sm); color: var(--hl-ink-3); }
.compose-actions { justify-content: space-between; }
.prose { font-size: 16px; margin-block: var(--hl-space-3); line-height: 1.75; white-space: pre-wrap; }
.prose :deep(img) { max-width: 100%; height: auto; border-radius: var(--hl-radius-sm); }
.prose :deep(pre) { white-space: pre-wrap; }
.accepted { margin-left: auto; }
.answers { background: var(--hl-surface); border: var(--hl-card-border); border-radius: var(--hl-radius-card); }
.answer-card { padding: 16px 20px; }
.answer-card + .answer-card { border-top: var(--hl-card-border); }
.actions { border-top: var(--hl-card-border); padding-top: 8px; gap: 4px; }
.actions button { padding-inline: 8px; }
.actions button[aria-pressed=true] { color: var(--hl-accent-text); }
.discussion h2 { font-size: 18px; }
strong { font-weight: 600; }
.editor [role="alert"] { color: var(--hl-danger-text); }
@media (max-width: 1023.98px) { .reading { max-width: 760px; } }
@media (min-width: 1024px) {
    .reading { grid-template-columns: minmax(0, 1fr) 300px; column-gap: 24px; }
    .reading aside { grid-column: 2; grid-row: 1 / span 2; position: sticky; top: calc(var(--hl-dock-height) + var(--hl-space-4)); }
    .discussion { grid-column: 1; }
}
@media (max-width: 1023.98px) { .editor .hl-checkbox { min-height: 44px; } }
</style>
