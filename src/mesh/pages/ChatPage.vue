<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HlAvatar, HlBadge, HlButton, HlCard, HlIcon, HlSegmented, HlState, HlTextarea, HlTicket, refreshUnreadCounts, toast } from '@/design'
import { useUnread } from '@/design/shell/HlAppShell.vue'
import { social, type ChatMessage, type Conversation } from '../social-api'
import { authDialog, meshUser } from '../session'

const route = useRoute(), router = useRouter()
const inboxTabs = useUnread()
const id = computed(() => String(route.params.id || ''))
const conversations = ref<Conversation[]>([]), messages = ref<ChatMessage[]>([])
const selected = computed(() => conversations.value.find(c => c.id === id.value))
const draft = ref(''), error = ref(''), busy = ref(false), historyBusy = ref(false), historyEnd = ref(false)
const scroll = ref<HTMLElement>()
let pending: { text: string, clientId: string } | undefined
let sequence = 0
let timer: ReturnType<typeof setInterval>
let initializedThread = ''
let lastReportedReadId = ''
function chatTime(value:string,relative=false){
    const date=new Date(value),now=new Date(),days=Math.floor((now.getTime()-date.getTime())/86400000)
    if(Number.isNaN(date.getTime()))return ''
    if(relative&&days>=7)return Math.floor(days/7)+'周前'
    if(relative&&days>0)return days+'天前'
    return date.toDateString()===now.toDateString()?date.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):date.toLocaleDateString('zh-CN',{month:'long',day:'numeric'})
}

async function load() {
    const request = ++sequence
    if (!meshUser.value) return
    const thread = id.value
    try {
        const list = await social.conversations()
        if (request !== sequence) return
        conversations.value = list
        if (thread) {
            const rows = await social.messages(thread)
            if (request !== sequence) return
            const latest = messages.value.at(-1)?.id
            const merged = new Map([...messages.value, ...rows].map(m => [m.id, m]))
            messages.value = [...merged.values()].sort((a,b) => a.id.length - b.id.length || a.id.localeCompare(b.id))
            if (latest !== rows.at(-1)?.id) {
                await nextTick()
                scroll.value?.scrollTo({ top: scroll.value.scrollHeight })
            }
            if (request !== sequence) return
            const latestId = rows.at(-1)?.id || ''
            const latestIncoming = [...rows].reverse().find(m => m.senderId !== meshUser.value?.userId)?.id || ''
            const hadUnread = (selected.value?.unread || 0) > 0
            const isInitial = initializedThread !== thread
            initializedThread = thread
            const hasNewIncoming = !isInitial && !!latestIncoming && latestIncoming !== lastReportedReadId
            if (isInitial && !hadUnread) {
                lastReportedReadId = latestIncoming
            } else if (latestId && (hadUnread || hasNewIncoming)) {
                await social.read(thread, latestId)
                if (request !== sequence) return
                lastReportedReadId = latestIncoming || latestId
                if (selected.value) selected.value.unread = 0
                void refreshUnreadCounts()
            }
        }
        error.value = ''
    } catch (e) {
        if (request === sequence) error.value = (e as Error).message
    } finally {
        if (request === sequence) schedulePoll()
    }
}
function schedulePoll() {
    clearTimeout(timer)
    if (unmounted) return
    timer = setTimeout(() => {
        if (!unmounted && document.visibilityState === 'visible' && !busy.value) void load()
        else if (!unmounted) schedulePoll()
    }, 5000)
}
let unmounted = false
watch([id, () => meshUser.value?.userId], () => {
    clearTimeout(timer)
    messages.value = []
    conversations.value = []
    historyEnd.value = false
    pending = undefined
    initializedThread = ''
    lastReportedReadId = ''
    draft.value = ''
    error.value = ''
    void load()
}, { immediate: true })
onUnmounted(() => { unmounted = true; ++sequence; clearTimeout(timer) })

async function earlier() {
    const first = messages.value[0], thread = id.value
    if (!first || !thread || historyBusy.value) return
    historyBusy.value = true
    try {
        const rows = await social.messages(thread, first.id)
        if (thread !== id.value || !meshUser.value) return
        messages.value = [...rows, ...messages.value]
        historyEnd.value = rows.length < 50
    } catch (e) {
        toast.error((e as Error).message)
    } finally {
        historyBusy.value = false
    }
}
async function send() {
    const text = draft.value, thread = id.value
    if (!text.trim() || busy.value || !thread) return
    if (pending?.text !== text) pending = { text, clientId: crypto.randomUUID() }
    busy.value = true
    try {
        await social.send(thread, text, pending.clientId)
        void refreshUnreadCounts()
        if (thread !== id.value) return
        if (draft.value === text) draft.value = ''
        pending = undefined
        await load()
    } catch (e) {
        toast.error((e as Error).message)
    } finally {
        busy.value = false
    }
}
function onEnter(event: KeyboardEvent) {
    if (event.isComposing) return
    event.preventDefault()
    void send()
}
</script>

<template>
    <section class="inbox" :class="{ active: !!id }">
        <HlCard class="rail">
            <h1 class="hl-display">收件箱</h1>
            <HlSegmented model-value="/chat" :options="inboxTabs" aria-label="收件箱" @update:model-value="router.push($event)" />
            <HlState v-if="!meshUser" kind="gated" title="登录后查看私信" action-label="登录" @action="authDialog='login'" />
            <template v-else>
                <RouterLink v-for="c in conversations" :key="c.id" :to="'/chat/'+c.id" class="conversation" :class="{ selected: c.id===id }">
                    <HlAvatar :name="c.peerName" :src="c.contextImage || c.peerAvatar" :size="40" />
                    <span class="summary"><strong>{{ c.peerName }}</strong><small>{{ c.contextTitle || c.lastMessage || '开始聊天' }}</small></span>
                    <span class="meta"><time>{{ chatTime(c.updatedAt,true) }}</time><HlBadge v-if="c.unread" :count="c.unread" /></span>
                </RouterLink>
                <HlState v-if="!conversations.length && !error" title="暂无会话" action-label="逛逛集市" @action="router.push('/marketplace')" />
            </template>
        </HlCard>
        <HlCard v-if="!id" class="prompt"><HlState title="选择一个会话" description="从左侧列表打开私信。" /></HlCard>
        <HlCard v-else class="thread">
            <header class="thread-head">
                <HlButton icon-only variant="ghost" aria-label="返回会话列表" @click="router.push('/chat')"><HlIcon name="arrow" /></HlButton>
                <RouterLink v-if="selected" :to="'/u/'+selected.peerId"><HlAvatar :src="selected.peerAvatar" :name="selected.peerName" /> {{ selected.peerName }}</RouterLink>
                <strong v-else>私信</strong>
            </header>
            <HlState v-if="!meshUser" kind="gated" title="登录后查看私信" action-label="登录" @action="authDialog='login'" />
            <template v-else>
                <RouterLink v-if="selected?.contextTitle" :to="{path:selected.contextKind==='rental'?'/rental':'/marketplace',query:{id:selected.contextPostId}}">
                    <HlTicket class="deal" :line="selected.contextKind==='rental'?'rental':'market'">
                        <img v-if="selected.contextImage" :src="selected.contextImage" alt="" />
                        <strong>{{ selected.contextTitle }}</strong>
                        <b v-if="selected.contextPrice!=null" class="hl-numeric">HK${{ selected.contextPrice }}</b><HlIcon name="chevronRight" />
                    </HlTicket>
                </RouterLink>
                <div ref="scroll" class="messages" role="log" aria-label="聊天记录">
                    <HlButton v-if="messages.length>=50 && !historyEnd" :loading="historyBusy" @click="earlier">加载更早消息</HlButton>
                    <div v-for="m in messages" :key="m.id" class="message" :class="{ mine:m.senderId===meshUser.userId }">
                        <RouterLink v-if="m.senderId!==meshUser.userId" :to="'/u/'+m.senderId" :aria-label="selected?.peerName || '查看主页'"><HlAvatar :src="selected?.peerAvatar" :name="selected?.peerName" :size="32" /></RouterLink>
                        <div class="bubble"><p>{{ m.content }}</p><small>
                            <template v-if="m.senderId===meshUser.userId"><HlIcon v-if="m.readByPeer" name="check" :size="13" />{{ m.readByPeer?'已读':'未读' }} · </template>{{ chatTime(m.createdAt) }}
                        </small></div>
                    </div>
                    <HlState v-if="!messages.length && !error" title="打个招呼吧" />
                </div>
                <form class="compose" @submit.prevent="send">
                    <HlTextarea v-model="draft" :rows="1" :maxlength="2000" aria-label="消息内容" placeholder="输入消息…" @keydown.enter.exact="onEnter" />
                    <HlButton type="submit" variant="primary" icon-only aria-label="发送消息" :loading="busy" :disabled="!draft.trim()"><HlIcon name="send" /></HlButton>
                </form>
            </template>
        </HlCard>
        <HlState v-if="error" class="load-error" kind="error" :description="error" action-label="重试" @action="load" />
    </section>
</template>
<style scoped>
.inbox {
    display: grid;
    grid-template-columns: 320px minmax(0, 1fr);
    height: min(840px, calc(100dvh - 110px));
    overflow: hidden;
    text-align: left;
    background: var(--hl-surface);
    border: var(--hl-card-border);
    border-radius: var(--hl-radius-card);
}
.rail, .thread, .prompt { min-width: 0; min-height: 0; padding: 0; border: 0; border-radius: 0; }
.rail { overflow-y: auto; border-right: var(--hl-card-border); }
.rail h1 { font-size: 20px; margin: 18px 16px 12px; }
.rail .hl-segmented { margin: 0 16px 12px; }
.prompt { display: grid; place-items: center; }
.inbox .hl-state { border: 0; }
.conversation, .thread-head, .thread-head a, .message, .compose, .deal :deep(.hl-ticket__body) { display: flex; align-items: center; gap: 10px; }
.conversation { padding: 12px 16px; border-top: var(--hl-card-border); }
.conversation:hover { background: var(--hl-surface-sunken); }
.conversation.selected { background: var(--hl-accent-soft); }
.summary { display: grid; flex: 1; min-width: 0; }
.summary > *, .deal strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meta { display: grid; justify-items: end; gap: 4px; }
time, .summary small, .bubble small { color: var(--hl-ink-3); font-size: 12px; }
.thread { display: flex; flex-direction: column; }
.thread-head { padding: 8px 16px; border-bottom: var(--hl-card-border); overflow-wrap: anywhere; }
strong, b, .thread-head { font-weight: 600; }
.deal { height: 56px; border: 0; border-bottom: var(--hl-card-border); border-radius: 0; font-size: 14px; }
.deal :deep(.hl-ticket__body) { padding: 7px 16px; min-width: 0; }
.deal img { width: 40px; height: 40px; object-fit: cover; border-radius: var(--hl-radius-sm); }
.deal strong { flex: 1; min-width: 0; font-weight: 500; }
.messages { flex: 1; min-height: 0; overflow: auto; padding: 16px; }
.message { align-items: flex-end; margin-bottom: 12px; }
.mine { justify-content: flex-end; }
.bubble { max-width: 80%; overflow-wrap: anywhere; border-radius: 12px; padding: 8px 12px; background: var(--hl-surface-sunken); color: var(--hl-ink); }
.bubble p { margin: 0; white-space: pre-wrap; }
.mine .bubble { background: var(--hl-accent-soft); }
.bubble small { color: var(--hl-ink-2); }
.compose { padding: 12px 16px; border-top: var(--hl-card-border); }
.compose :deep(textarea) { flex: 1; min-width: 0; min-height: 44px; resize: none; }
.load-error { grid-column: 1 / -1; }
@media (max-width: 1023.98px) {
    .inbox { grid-template-columns: minmax(0, 1fr); height: auto; }
    .rail { border: 0; }
    .active .rail, .prompt { display: none; }
    .inbox.active { border: 0; border-radius: 0; }
    .thread { height: 100dvh; padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom); }
}
</style>
