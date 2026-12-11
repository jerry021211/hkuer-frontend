<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { HlButton, HlCard, HlChip, HlField, HlSkeleton, HlState, HlTextarea, toast } from '@/design'
import { authDialog, meshUser } from '../session'
import { moderationApi, type ModerationStatus } from '../moderation'

const route = useRoute()
const state = ref<ModerationStatus>(), error = ref(''), loading = ref(false), busy = ref(false), reason = ref('')
let sequence = 0, timer: ReturnType<typeof setTimeout> | undefined
const processing = computed(() => !!state.value && ['QUEUED', 'PROCESSING', 'RETRY_WAIT'].includes(state.value.reviewStatus))
const copy = computed(() => {
    const labels: Record<string, [string, string]> = {
        QUEUED: ['已提交，等待审核', '内容已经保存。审核会在后台继续，你可以放心离开此页面。'],
        PROCESSING: ['正在审核', '我们正在检查这版内容，审核完成后会通知你。'],
        RETRY_WAIT: ['审核稍有延迟', '审核服务暂时繁忙，系统会自动重试，无需再次发布。'],
        NEEDS_ATTENTION: ['等待人工处理', '内容已保存并转交处理，处理完成前不会公开。'],
        PUBLISHED: ['内容已发布', '审核已经完成，其他人现在可以查看你的内容。'],
        REJECTED: ['内容未通过审核', '请根据提示修改内容，保存后会重新审核。'],
        LOCAL_BLOCKED: ['本地关键词检查未通过', '内容已保存，尚未进入云端安全审核。请根据下方原因修改后重新提交。'],
        AD_REVIEW: ['安全审核已完成，暂未公开', '内容仍处于广告待处理状态，请查看下方原因和修改提示。'],
        HIDDEN: ['内容已下架', '这条内容目前不会公开展示。'],
        SUPERSEDED: ['内容已经更新', '当前审核记录已失效，请刷新查看最新版本。']
    }
    return labels[state.value?.reviewStatus || ''] || ['内容审核', '查看内容的处理进度。']
})
const preview = computed(() => {
    const s = state.value
    if (!s) return '/profile/posts'
    const prefix = ({ qa: '/question/', job: '/jobs/', life: '/life/', market: '/marketplace/', rental: '/rental/' } as Record<string, string>)[s.kind || '']
    return (prefix || '/user/post/') + s.postId
})
const displayReason = computed(() => state.value?.reason?.trim() || (
    state.value?.reviewStatus === 'LOCAL_BLOCKED' ? '内容命中本地关键词规则，请修改后重新提交；如认为误判，请联系管理员复核。' :
    state.value?.reviewStatus === 'REJECTED' ? '内容未通过审核，但暂未提供具体原因，请联系管理员复核。' :
    state.value?.reviewStatus === 'AD_REVIEW' ? '内容被标记为广告待处理，尚未公开；暂未提供具体命中信息，请联系管理员复核。' : ''
))
function stop() { clearTimeout(timer); timer = undefined }
async function load(reset = false) {
    stop()
    const current = ++sequence, id = String(route.params.id)
    if (reset) { state.value = undefined; reason.value = ''; error.value = '' }
    if (!meshUser.value || document.hidden) { loading.value = false; return }
    loading.value = !state.value
    let retry = false
    try {
        const result = await moderationApi.status(id)
        if (current !== sequence) return
        if (state.value && result.version !== state.value.version) reason.value = ''
        state.value = result; error.value = ''
        retry = ['QUEUED', 'PROCESSING', 'RETRY_WAIT'].includes(result.reviewStatus)
    } catch (e) {
        if (current !== sequence) return
        const failure = e as Error & { code?: string }
        error.value = failure.message
        retry = !['401', '403', '404'].includes(failure.code || '')
    } finally {
        if (current === sequence) {
            loading.value = false
            if (retry && !document.hidden && meshUser.value) timer = setTimeout(() => load(), 4000)
        }
    }
}
async function act(approve?: boolean) {
    if (!state.value || busy.value) return
    busy.value = true; stop(); ++sequence
    const { postId, version } = state.value
    try {
        if (approve === undefined) await moderationApi.retry(postId, version)
        else await moderationApi.decide(postId, version, approve, reason.value.trim())
        reason.value = ''; toast.success(approve === undefined ? '已安排重新审核' : '审核结果已保存')
    } catch (e) { toast.error((e as Error).message) }
    finally { busy.value = false; await load() }
}
function visibility() { if (document.hidden) { stop(); ++sequence } else void load() }
document.addEventListener('visibilitychange', visibility)
watch(() => [route.params.id, meshUser.value?.userId], () => load(true), { immediate: true })
onBeforeUnmount(() => { stop(); ++sequence; document.removeEventListener('visibilitychange', visibility) })
</script>

<template>
    <section class="review-page" data-line="qa">
        <RouterLink class="return-link" to="/profile/posts">← 我的发布</RouterLink>
        <HlState v-if="!meshUser" kind="gated" title="登录后查看审核状态" description="仅作者和管理员可以查看这条内容的审核信息。"
            action-label="登录" @action="authDialog = 'login'" />
        <HlSkeleton v-else-if="loading && !state" height="12rem" />
        <HlState v-else-if="error && !state" kind="error" :description="error" action-label="重试" @action="load()" />
        <HlCard v-else-if="state" variant="tile" class="review-card">
            <header aria-live="polite">
                <HlChip variant="minibus" line="qa">内容审核</HlChip>
                <p class="post-name">{{ state.title }}</p>
                <h1 class="hl-display">{{ copy[0] }}</h1><p>{{ copy[1] }}</p>
            </header>
            <ol class="steps" aria-label="发布进度">
                <li class="done">内容已保存</li>
                <li :class="{ done: [1, 3].includes(state.postStatus), current: processing || state.reviewStatus === 'NEEDS_ATTENTION',
                    blocked: ['REJECTED', 'LOCAL_BLOCKED'].includes(state.reviewStatus) }">
                    {{ state.reviewStatus === 'LOCAL_BLOCKED' ? '关键词待修改' : '安全审核' }}
                </li>
                <li :class="{ done: state.postStatus === 1, current: state.reviewStatus === 'AD_REVIEW', blocked: state.reviewStatus === 'HIDDEN' }">公开展示</li>
            </ol>
                <section v-if="displayReason" class="moderation-reason" aria-labelledby="review-reason-title">
                    <h2 id="review-reason-title">{{ state.reviewStatus === 'AD_REVIEW' ? '暂未公开的原因' : ['REJECTED', 'LOCAL_BLOCKED'].includes(state.reviewStatus) ? '未通过原因' : '处理说明' }}</h2>
                    <p>{{ displayReason }}</p>
                    <template v-if="['AD_REVIEW', 'LOCAL_BLOCKED'].includes(state.reviewStatus) && state.matchedAdWords?.length">
                        <p class="reason-label">当前文本命中的广告关键词</p>
                        <ul class="reason-keywords" aria-label="当前文本命中的广告关键词"><li v-for="word in state.matchedAdWords" :key="word"><HlChip variant="sun">{{ word }}</HlChip></li></ul>
                        <p class="moderation-hint">请检查标题和正文中这些词语所在的句子，修改可能被识别为广告推广的表达。关键词匹配可能存在误判，如有疑问请联系管理员复核。</p>
                    </template>
                    <p v-if="state.reviewStatus === 'AD_REVIEW' && state.canEdit" class="moderation-hint">修改后会重新进行安全审核，但已有的广告待处理状态不会自动解除，仍需完成复核。</p>
                    <p v-else-if="state.reviewStatus === 'LOCAL_BLOCKED' && state.canEdit" class="moderation-hint">修改后会重新检查这一版内容；本地检查通过后才会进入云端安全审核，全部通过后才会公开。</p>
                    <p v-else-if="state.reviewStatus === 'REJECTED' && state.canEdit" class="moderation-hint">请根据原因修改标题和正文，保存后会重新审核。如认为误判，请联系管理员复核。</p>
                </section>
            <div class="controls">
                <RouterLink :to="preview">{{ state.postStatus === 1 ? '查看内容' : '预览已保存内容' }}</RouterLink>
                <RouterLink v-if="state.canEdit && state.kind" :to="'/edit/' + state.postId">修改内容</RouterLink>
                <HlButton size="sm" :disabled="busy || loading" @click="load()">刷新状态</HlButton>
            </div>
            <p v-if="state.postStatus === 4" class="note">审核期间仅你和管理员可以查看内容。修改后会审核新版本。</p>
            <section v-if="state.textSnapshot !== undefined" class="manual">
                <h2>人工审核 · 第 {{ state.version }} 版</h2>
                <p>以下为本次待审文本。决定仅对当前版本生效。</p>
                <pre>{{ state.textSnapshot }}</pre>
                <p v-if="state.lastError" role="alert">处理异常：{{ state.lastError }}</p>
                <p v-if="state.attempts !== undefined" class="note">已尝试 {{ state.attempts }} 次<span v-if="state.requestId"> · 请求编号 {{ state.requestId }}</span></p>
                <template v-if="state.canDecide">
                    <p v-if="state.reviewStatus === 'LOCAL_BLOCKED'" class="note">确认属于关键词误判后，可解除本地拦截并提交云审核，此操作不会直接公开内容。</p>
                    <HlField label="审核理由" for-id="moderation-reason">
                        <HlTextarea id="moderation-reason" v-model="reason" :rows="3" :maxlength="500" placeholder="填写处理依据，会保存在审核记录中" />
                    </HlField>
                    <div class="controls">
                        <HlButton variant="primary" :disabled="busy || !reason.trim() || processing" @click="act(true)">{{ state.reviewStatus === 'LOCAL_BLOCKED' ? '解除拦截并提交云审核' : '审核通过' }}</HlButton>
                        <HlButton variant="danger" :disabled="busy || !reason.trim()" @click="act(false)">不予通过</HlButton>
                    </div>
                </template>
                <HlButton v-if="state.canRetry" :disabled="busy" @click="act()">重新安排机器审核</HlButton>
            </section>
            <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="load()" />
        </HlCard>
    </section>
</template>
<style scoped>
.review-page { max-width: 760px; margin-inline: auto; overflow-wrap: anywhere; }
.review-card, .manual { display: grid; gap: var(--hl-space-4); min-width: 0; }
.return-link, .controls a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 700; }
.return-link { margin-bottom: var(--hl-space-2); }
.review-card h1 { font-size: var(--hl-text-3xl); margin: var(--hl-space-2) 0; }
.review-card h2 { font-size: var(--hl-text-lg); margin: 0; }
.review-card p { margin: 0; }
.review-card .post-name { margin-top: var(--hl-space-3); color: var(--hl-ink-2); }
.steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--hl-space-2); list-style: none; padding: 0; margin: var(--hl-space-2) 0; }
.steps li { border-top: var(--hl-space-2) solid var(--hl-stroke); padding-top: var(--hl-space-2); font-weight: 700; font-size: var(--hl-text-sm); }
.steps .done { border-color: var(--hl-qa-fill); }
.steps .current { border-color: var(--hl-sun); }
.steps .blocked { border-color: var(--hl-danger); }
.moderation-reason { display: grid; gap: var(--hl-space-2); padding: var(--hl-space-4); background: var(--hl-surface-sunken); border-radius: var(--hl-radius-md); white-space: pre-wrap; }
.reason-keywords, .controls { display: flex; align-items: center; gap: var(--hl-space-2); flex-wrap: wrap; }
.reason-keywords { list-style: none; margin: 0; padding: 0; }
.reason-keywords li { min-width: 0; max-width: 100%; }
.reason-keywords .hl-chip { white-space: normal; }
.controls a { padding: var(--hl-space-1) var(--hl-space-3); border: var(--hl-sticker-border); border-radius: var(--hl-radius-pill); background: var(--hl-line-soft); color: var(--hl-line-text); }
.note, .moderation-hint { color: var(--hl-ink-2); font-size: var(--hl-text-sm); }
.manual { padding-top: var(--hl-space-4); border-top: var(--hl-card-border); }
.manual pre { white-space: pre-wrap; overflow-wrap: anywhere; max-height: 24rem; overflow: auto; margin: 0; padding: var(--hl-space-3); background: var(--hl-surface-sunken); border-radius: var(--hl-radius-sm); font-family: var(--hl-font-mono); }
.manual > .hl-btn { justify-self: start; }
.review-card [role="alert"] { color: var(--hl-danger-text); }
</style>
