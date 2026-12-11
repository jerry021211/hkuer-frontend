<script setup lang="ts">
import { computed } from 'vue'
import { zoneFromLine, type LineKey } from '../lines'
import { totalUnreadCount } from '../unread'
import HlIcon from '../components/HlIcon.vue'
import HlBadge from '../components/HlBadge.vue'

const props = defineProps<{
    activeLine: LineKey
    activePath: string
}>()

const emit = defineEmits<{
    openCreate: []
}>()

const isInbox = computed(() => props.activePath.startsWith('/chat') || props.activePath.startsWith('/notifications'))
const activeZone = computed(() => (isInbox.value ? 'inbox' : zoneFromLine(props.activeLine)))
</script>

<template>
    <div class="hl-mobile-dock-wrap">
        <nav class="hl-mobile-dock" aria-label="底部主导航">
            <RouterLink to="/home" class="hl-tab-item" :class="{ 'is-active': activeZone === 'square' }">
                <HlIcon name="tram" :size="20" />
                <span>广场</span>
            </RouterLink>

            <RouterLink to="/courses" class="hl-tab-item" :class="{ 'is-active': activeZone === 'course' }">
                <HlIcon name="book" :size="20" />
                <span>课程</span>
            </RouterLink>

            <button type="button" class="hl-tab-fab hl-tactile" aria-label="发布内容" @click="emit('openCreate')">
                <HlIcon name="plus" :size="24" :stroke-width="2.5" />
            </button>

            <RouterLink to="/marketplace" class="hl-tab-item" :class="{ 'is-active': activeZone === 'market' }">
                <HlIcon name="tag" :size="20" />
                <span>集市</span>
            </RouterLink>

            <RouterLink to="/chat" class="hl-tab-item" :class="{ 'is-active': activeZone === 'inbox' }">
                <span class="hl-tab-item__icon-wrap">
                    <HlIcon name="chat" :size="20" />
                    <span v-if="totalUnreadCount > 0" class="hl-tab-item__badge">
                        <HlBadge :count="totalUnreadCount" />
                    </span>
                </span>
                <span>消息</span>
            </RouterLink>
        </nav>
    </div>
</template>

<style scoped>
.hl-mobile-dock-wrap {
    position: fixed;
    top: auto;
    left: 0;
    right: 0;
    bottom: 0;
    width: 100%;
    height: auto;
    z-index: var(--hl-z-dock);
    padding: 0 12px calc(10px + env(safe-area-inset-bottom, 0px));
    pointer-events: none;
}

.hl-mobile-dock {
    pointer-events: auto;
    width: 100%;
    max-width: 520px;
    margin: 0 auto;
    height: 62px;
    padding: 6px 8px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr)) auto repeat(2, minmax(0, 1fr));
    align-items: center;
    gap: 6px;
    border-radius: var(--hl-radius-pill);
    border: var(--hl-sticker-border);
    background: var(--hl-surface);
    box-shadow: var(--hl-shadow-float);
}

.hl-tab-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    width: 100%;
    min-width: 48px;
    min-height: 46px;
    border-radius: var(--hl-radius-pill);
    color: var(--hl-ink-2);
    font-size: 11px;
    font-weight: 800;
    transition: background-color var(--hl-dur-state) var(--hl-ease-out), color var(--hl-dur-state) var(--hl-ease-out);
}

.hl-tab-item.is-active {
    background: var(--hl-primary-bg);
    color: var(--hl-on-primary);
}

.hl-tab-item__icon-wrap {
    position: relative;
    display: inline-flex;
}

.hl-tab-item__badge {
    position: absolute;
    top: -8px;
    right: -12px;
}

.hl-tab-fab {
    width: 52px;
    height: 52px;
    margin-top: -14px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    border: var(--hl-sticker-border);
    background: var(--hl-fab-bg);
    color: var(--hl-fab-ink);
    box-shadow: var(--hl-shadow-pop);
    cursor: pointer;
}
</style>
