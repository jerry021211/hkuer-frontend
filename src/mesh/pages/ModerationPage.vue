<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { message } from 'ant-design-vue'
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
        reason.value = ''; message.success(approve === undefined ? '已安排重新审核' : '审核结果已保存')
    } catch (e) { message.error((e as Error).message) }
    finally { busy.value = false; await load() }
}
function visibility() { if (document.hidden) { stop(); ++sequence } else void load() }
document.addEventListener('visibilitychange', visibility)
watch(() => [route.params.id, meshUser.value?.userId], () => load(true), { immediate: true })
onBeforeUnmount(() => { stop(); ++sequence; document.removeEventListener('visibilitychange', visibility) })
</script>

<template>
    <section class="moderation-page">
        <RouterLink class="moderation-back" to="/profile/posts">← 我的发布</RouterLink>
        <div v-if="!meshUser" class="panel moderation-card">
            <h1>登录后查看审核状态</h1><p class="muted">仅作者和管理员可以查看这条内容的审核信息。</p>
            <button class="primary" @click="authDialog = 'login'">登录</button>
        </div>
        <div v-else class="panel moderation-card" aria-live="polite">
            <a-skeleton v-if="loading && !state" active />
            <template v-if="state">
                <div class="moderation-symbol" :class="{ success: state.postStatus === 1, rejected: state.postStatus === 5 }" aria-hidden="true">{{ state.postStatus === 1 ? '✓' : state.postStatus === 5 ? '!' : '◷' }}</div>
                <p class="moderation-eyebrow">{{ state.title }}</p>
                <h1>{{ copy[0] }}</h1><p class="moderation-description">{{ copy[1] }}</p>
                <ol class="moderation-steps" aria-label="发布进度"><li class="done">内容已保存</li><li :class="{ done: [1,3].includes(state.postStatus), current: processing }">{{ state.reviewStatus === 'LOCAL_BLOCKED' ? '关键词待修改' : '安全审核' }}</li><li :class="{ done: state.postStatus === 1 }">公开展示</li></ol>
                <section v-if="displayReason" class="moderation-reason" aria-labelledby="review-reason-title">
                    <h2 id="review-reason-title">{{ state.reviewStatus === 'AD_REVIEW' ? '暂未公开的原因' : ['REJECTED', 'LOCAL_BLOCKED'].includes(state.reviewStatus) ? '未通过原因' : '处理说明' }}</h2>
                    <p>{{ displayReason }}</p>
                    <template v-if="['AD_REVIEW', 'LOCAL_BLOCKED'].includes(state.reviewStatus) && state.matchedAdWords?.length">
                        <p class="reason-label">当前文本命中的广告关键词</p>
                        <ul class="reason-keywords" aria-label="当前文本命中的广告关键词"><li v-for="word in state.matchedAdWords" :key="word">{{ word }}</li></ul>
                        <p class="moderation-hint">请检查标题和正文中这些词语所在的句子，修改可能被识别为广告推广的表达。关键词匹配可能存在误判，如有疑问请联系管理员复核。</p>
                    </template>
                    <p v-if="state.reviewStatus === 'AD_REVIEW' && state.canEdit" class="moderation-hint">修改后会重新进行安全审核，但已有的广告待处理状态不会自动解除，仍需完成复核。</p>
                    <p v-else-if="state.reviewStatus === 'LOCAL_BLOCKED' && state.canEdit" class="moderation-hint">修改后会重新检查这一版内容；本地检查通过后才会进入云端安全审核，全部通过后才会公开。</p>
                    <p v-else-if="state.reviewStatus === 'REJECTED' && state.canEdit" class="moderation-hint">请根据原因修改标题和正文，保存后会重新审核。如认为误判，请联系管理员复核。</p>
                </section>
                <div class="moderation-actions">
                    <RouterLink :to="preview" :class="{ primary: state.postStatus === 1 }">{{ state.postStatus === 1 ? '查看内容' : '预览已保存内容' }}</RouterLink>
                    <RouterLink v-if="state.canEdit && state.kind" :to="'/edit/' + state.postId" class="primary">修改内容</RouterLink>
                    <button :disabled="busy || loading" @click="load()">刷新状态</button>
                </div>
                <p v-if="state.postStatus === 4" class="muted">审核期间仅你和管理员可以查看内容。修改后会审核新版本。</p>
                <section v-if="state.textSnapshot !== undefined" class="moderation-admin">
                    <h2>人工审核 · 第 {{ state.version }} 版</h2>
                    <p class="muted">以下为本次待审文本。决定仅对当前版本生效。</p>
                    <pre>{{ state.textSnapshot }}</pre>
                    <p v-if="state.lastError" class="error">处理异常：{{ state.lastError }}</p>
                    <p v-if="state.attempts !== undefined" class="muted">已尝试 {{ state.attempts }} 次<span v-if="state.requestId"> · 请求编号 {{ state.requestId }}</span></p>
                    <template v-if="state.canDecide">
                        <p v-if="state.reviewStatus === 'LOCAL_BLOCKED'" class="muted">确认属于关键词误判后，可解除本地拦截并提交云审核，此操作不会直接公开内容。</p>
                        <label for="moderation-reason">审核理由</label><textarea id="moderation-reason" v-model="reason" rows="3" maxlength="500" placeholder="填写处理依据，会保存在审核记录中" />
                        <div class="moderation-actions"><button class="primary" :disabled="busy || !reason.trim() || processing" @click="act(true)">{{ state.reviewStatus === 'LOCAL_BLOCKED' ? '解除拦截并提交云审核' : '审核通过' }}</button><button :disabled="busy || !reason.trim()" @click="act(false)">不予通过</button></div>
                    </template>
                    <button v-if="state.canRetry" :disabled="busy" @click="act()">重新安排机器审核</button>
                </section>
            </template>
            <p v-if="error" class="error" role="alert">{{ error }}</p>
            <button v-if="error && !state" @click="load()">重试</button>
        </div>
    </section>
</template>

<style scoped>
.moderation-page{max-width:780px;margin:28px auto;padding:0 16px}.moderation-back{display:inline-block;margin-bottom:18px;color:var(--muted,#64748b)}.moderation-card{padding:36px;border-radius:20px}.moderation-symbol{width:58px;height:58px;display:grid;place-items:center;border-radius:50%;font-size:30px;background:#fff3db;color:#9b640a;margin-bottom:20px}.moderation-symbol.success{background:#e7f5ee;color:#24734b}.moderation-symbol.rejected{background:#fcebe8;color:#b23c2c}.moderation-eyebrow{color:#64748b;overflow-wrap:anywhere}.moderation-card h1{font-size:28px;margin:8px 0 12px}.moderation-description{line-height:1.8;color:#526070}.moderation-steps{display:flex;list-style:none;padding:0;margin:26px 0;gap:12px}.moderation-steps li{flex:1;border-top:3px solid #e2e8f0;padding-top:10px;color:#64748b;font-size:13px}.moderation-steps .done{border-color:#38966b;color:#24734b}.moderation-steps .current{border-color:#dba43b;color:#90600b}.moderation-reason{padding:16px;background:#f8fafc;border-radius:10px;line-height:1.8;white-space:pre-wrap}.moderation-reason h2{font-size:16px;margin:0 0 10px}.moderation-reason p{margin:8px 0;overflow-wrap:anywhere}.moderation-reason .reason-label{font-size:13px;color:#64748b;margin-top:16px}.reason-keywords{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:8px 0 14px}.reason-keywords li{padding:3px 10px;border-radius:6px;background:#fff0dc;color:#895319;overflow-wrap:anywhere;max-width:100%}.moderation-reason .moderation-hint{font-size:13px;color:#526070}.moderation-actions{display:flex;gap:12px;flex-wrap:wrap;margin:22px 0}.moderation-actions>a,.moderation-actions>button{padding:10px 16px;border-radius:9px;border:1px solid #dde3e9;display:inline-flex;align-items:center}.moderation-admin{margin-top:32px;padding-top:24px;border-top:1px solid #e2e8f0}.moderation-admin h2{font-size:18px}.moderation-admin pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:460px;overflow:auto;background:#f8fafc;padding:16px;border-radius:10px;font-family:inherit;line-height:1.8}.moderation-admin textarea{width:100%;box-sizing:border-box;margin-top:8px}.moderation-card .muted{font-size:13px;line-height:1.8}@media(max-width:600px){.moderation-page{margin:16px auto;padding:0 10px}.moderation-card{padding:24px 18px}.moderation-card h1{font-size:24px}.moderation-actions>a,.moderation-actions>button{justify-content:center;flex:1}.moderation-steps{gap:7px}}
</style>
