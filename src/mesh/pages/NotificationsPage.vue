<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { HlButton, HlCard, HlSegmented, HlSkeleton, HlState, refreshUnreadCounts, toast } from '@/design'
import { useUnread } from '@/design/shell/HlAppShell.vue'
import { social, type Notice } from '../social-api'
import { meshUser, authDialog } from '../session'
import { dateText } from '../api'

const router = useRouter(), inboxTabs = useUnread()
const items = ref<Notice[]>([]), page = ref(1), total = ref(0)
const tab = ref('interaction'), error = ref(''), loading = ref(false)
const tabs = [{ value:'interaction', label:'互动' }, { value:'system', label:'系统' }]
const pages = computed(() => Math.max(1, Math.ceil(total.value / 20)))
let sequence = 0

async function load() {
    const request = ++sequence
    if (!meshUser.value) {
        items.value = []
        total.value = 0
        return
    }
    loading.value = true
    error.value = ''
    try {
        const data = await social.notifications(page.value, tab.value)
        if (request !== sequence) return
        items.value = data.records.filter(n => tab.value === 'system' ? n.kind === 'system' : n.kind !== 'system')
        total.value = data.total
    } catch (e) {
        if (request === sequence) error.value = (e as Error).message
    } finally {
        if (request === sequence) loading.value = false
    }
}
watch([() => meshUser.value?.userId, page, tab], load, { immediate:true })
function switchTab(value: string) {
    page.value = 1
    tab.value = value
}
async function open(n: Notice) {
    try {
        await social.readNotice(n.id)
        n.isRead = true
        void refreshUnreadCounts()
        if (n.targetPath?.startsWith('/') && !n.targetPath.startsWith('//')) await router.push(n.targetPath)
    } catch (e) { toast.error((e as Error).message) }
}
async function readAll() {
    try {
        await social.readNotice()
        await Promise.all([load(), refreshUnreadCounts()])
    } catch (e) { toast.error((e as Error).message) }
}
</script>

<template>
    <section class="notices">
        <HlCard class="panel">
            <h1 class="hl-display">收件箱</h1>
            <HlSegmented model-value="/notifications" :options="inboxTabs" aria-label="收件箱" @update:model-value="router.push($event)" />
            <div class="toolbar"><HlSegmented :model-value="tab" :options="tabs" aria-label="通知类型" @update:model-value="switchTab" />
                <HlButton v-if="meshUser && items.some(n=>!n.isRead)" size="sm" variant="ghost" @click="readAll">全部标为已读</HlButton>
            </div>
            <HlState v-if="!meshUser" kind="gated" title="登录查看通知" action-label="登录" @action="authDialog='login'" />
            <HlState v-else-if="error" kind="error" :description="error" action-label="重试" @action="load" />
            <HlSkeleton v-else-if="loading" />
            <HlState v-else-if="!items.length" :title="tab==='system'?'暂无系统通知':'暂无互动消息'" />
            <button v-for="n in loading ? [] : items" :key="n.id" class="notice" :class="{unread:!n.isRead}" @click="open(n)">
                <strong>{{ n.title }}</strong><span v-if="!n.isRead" class="hl-sr-only">未读</span>
                <p>{{ n.content }}</p><time class="hl-mono">{{ dateText(n.createdAt) }}</time>
            </button>
            <nav v-if="pages>1" class="pager" aria-label="通知分页">
                <HlButton :disabled="page<=1 || loading" @click="page--">上一页</HlButton>
                <span class="hl-mono">{{ page }} / {{ pages }}</span>
                <HlButton :disabled="page>=pages || loading" @click="page++">下一页</HlButton>
            </nav>
        </HlCard>
    </section>
</template>
<style scoped>
.notices { max-width: 780px; margin: auto; text-align: left; }
.panel { padding: 0; overflow: hidden; }
h1 { margin: 16px 20px 12px; font-size: 20px; }
.panel > .hl-segmented { margin: 0 20px; }
.toolbar, .pager { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 20px; flex-wrap: wrap; }
.notice { position: relative; display: block; width: 100%; padding: 16px 22px; text-align: left; border: 0; border-top: var(--hl-card-border); background: var(--hl-surface); cursor: pointer; overflow-wrap: anywhere; }
.notice strong { font-size: 15px; font-weight: 500; color: var(--hl-ink-2); }
.notice:hover { background: var(--hl-surface-sunken); }
.unread strong { font-weight: 600; color: var(--hl-ink); }
.unread::before { content: ""; position: absolute; top: 24px; left: 9px; width: 6px; height: 6px; border-radius: 50%; background: var(--hl-accent); }
.notice p { margin: 4px 0; white-space: pre-wrap; font-size: 14px; color: var(--hl-ink-2); }
time { font-size: 12px; color: var(--hl-ink-3); }
.pager { justify-content: center; border-top: var(--hl-card-border); }
</style>
