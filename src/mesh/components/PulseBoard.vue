<script setup lang="ts">
import { onActivated, onBeforeUnmount, onDeactivated, onMounted } from 'vue'
import { HlCard } from '@/design'
import type { HomeInfo } from '../api'

defineProps<{ home?: HomeInfo }>()
const emit = defineEmits<{ refresh: [] }>()
function visibility() {
    if (document.visibilityState === 'visible') emit('refresh')
}
function listen() { document.addEventListener('visibilitychange', visibility) }
function stop() { document.removeEventListener('visibilitychange', visibility) }
onMounted(listen)
onActivated(listen)
onDeactivated(stop)
onBeforeUnmount(stop)
</script>

<template>
    <HlCard class="notices">
        <header><h2>公告</h2><RouterLink to="/announcements">全部 →</RouterLink></header>
        <RouterLink v-for="item in home?.announcements.slice(0, 3)" :key="item.id" :to="'/announcements/' + item.id" class="notice">
            <time class="hl-mono" :datetime="item.createdAt">{{ item.createdAt.slice(5, 10) }}</time>
            <span>{{ item.title }}</span>
        </RouterLink>
        <span v-if="!home?.announcements.length">{{ home ? '暂无公告' : '加载中…' }}</span>
    </HlCard>
</template>

<style scoped>
header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
h2 { margin: 0; font-size: 14px; font-weight: 600; }
header a { font-size: var(--hl-text-xs); color: var(--hl-ink-3); }
a:hover { color: var(--hl-accent-text); }
.notices { font-size: var(--hl-text-sm); }
.notice { display: flex; gap: 12px; align-items: center; line-height: 26px; }
.notice time { flex: none; white-space: nowrap; }
.notice span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
time, .notices > span { color: var(--hl-ink-3); font-size: var(--hl-text-xs); }
</style>
