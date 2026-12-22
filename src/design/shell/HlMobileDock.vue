<script setup lang="ts">
import { computed } from 'vue'
import { zoneFromLine, type LineKey } from '../lines'
import { totalUnreadCount } from '../unread'
import { authDialog, meshUser } from '@/mesh/session'
import HlIcon from '../components/HlIcon.vue'
import HlBadge from '../components/HlBadge.vue'

const props = defineProps<{
    activeLine: LineKey
    activePath: string
}>()

const emit = defineEmits<{
    openCreate: []
}>()

const activeZone = computed(() => {
    if (props.activePath.startsWith('/profile') || props.activePath === '/me/activities') return 'profile'
    if (props.activePath.startsWith('/chat') || props.activePath.startsWith('/notifications')) return 'inbox'
    return zoneFromLine(props.activeLine)
})
</script>

<template>
    <nav class="hl-mobile-dock" aria-label="底部主导航">
        <RouterLink
            to="/home"
            class="hl-tab-item"
            :class="{ 'is-active': activeZone === 'square' || activeZone === 'market' }"
        >
            <HlIcon name="home" :size="20" />
            <span>首页</span>
        </RouterLink>

        <RouterLink to="/courses" class="hl-tab-item" :class="{ 'is-active': activeZone === 'course' }">
            <HlIcon name="book" :size="20" />
            <span>课程</span>
        </RouterLink>

        <button type="button" class="hl-tab-fab hl-tactile" aria-label="发帖" @click="emit('openCreate')">
            <HlIcon name="plus" :size="24" />
        </button>

        <RouterLink to="/chat" class="hl-tab-item" :class="{ 'is-active': activeZone === 'inbox' }">
            <span class="hl-tab-item__icon">
                <HlIcon name="mail" :size="20" />
                <HlBadge :count="totalUnreadCount" />
            </span>
            <span>消息</span>
        </RouterLink>

        <RouterLink v-if="meshUser" to="/profile/info" class="hl-tab-item" :class="{ 'is-active': activeZone === 'profile' }">
            <HlIcon name="user" :size="20" />
            <span>我的</span>
        </RouterLink>
        <button v-else type="button" class="hl-tab-item" @click="authDialog = 'login'">
            <HlIcon name="user" :size="20" />
            <span>我的</span>
        </button>
    </nav>
</template>

<style scoped>
.hl-mobile-dock {
    position: fixed;
    inset: auto 0 0;
    z-index: var(--hl-z-dock);
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    align-items: center;
    height: calc(var(--hl-tabbar-height) + env(safe-area-inset-bottom, 0px));
    padding-bottom: env(safe-area-inset-bottom, 0px);
    border-top: 1px solid var(--hl-stroke);
    background: var(--hl-surface);
}

.hl-tab-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    height: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--hl-ink-2);
    font-size: var(--hl-text-xs);
    font-weight: 500;
    line-height: 1.4;
    cursor: pointer;
    transition: color var(--hl-dur-press);
}

.hl-tab-item.is-active {
    color: var(--hl-accent-text);
}

.hl-tab-item__icon {
    position: relative;
    display: flex;
}

.hl-tab-item__icon .hl-badge {
    position: absolute;
    top: -6px;
    left: 12px;
}

.hl-tab-fab {
    justify-self: center;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border-radius: 10px;
    border: 0;
    background: var(--hl-fab-bg);
    color: var(--hl-fab-ink);
    cursor: pointer;
}

.hl-tab-fab:active {
    background: var(--hl-accent-hover);
}
</style>
