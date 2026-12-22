<script setup lang="ts">
import { LINES, type LineKey } from '../lines'
import { currentTheme, toggleTheme } from '../theme'
import { unreadChatCount, unreadNoticeCount } from '../unread'
import HlButton from '../components/HlButton.vue'
import { authDialog, meshUser } from '@/mesh/session'
import HlIcon from '../components/HlIcon.vue'
import HlAvatar from '../components/HlAvatar.vue'
import HlBadge from '../components/HlBadge.vue'

const props = defineProps<{
    activeLine: LineKey
    activePath: string
}>()

const emit = defineEmits<{
    openCreate: []
    openSearch: []
}>()

const isBoardPath = (path: string) =>
    /^\/(home|courses|jobs|life|activities|me\/activities|marketplace|rental|roommates|question|tag|create)(\/|$)/.test(path)
</script>

<template>
    <header class="hl-tram-dock-wrap">
        <div class="hl-tram-dock">
            <RouterLink to="/home" class="hl-brand" aria-label="HKUloop 首页">
                <span class="hl-brand__badge" aria-hidden="true">H</span>
                HKUloop
            </RouterLink>

            <nav class="hl-dock-nav" aria-label="版块导航">
                <RouterLink
                    v-for="line in LINES"
                    :key="line.key"
                    :to="line.route"
                    class="hl-nav-tab"
                    :class="{ 'is-active': props.activeLine === line.key && isBoardPath(props.activePath) }"
                >
                    {{ line.label }}
                </RouterLink>
            </nav>

            <div class="hl-dock-actions">
                <button
                    type="button"
                    class="hl-nav-action hl-dock-search"
                    aria-label="全站搜索 (⌘K)"
                    @click="emit('openSearch')"
                >
                    <HlIcon name="search" :size="18" />
                    <span>搜索帖子、课程、商品</span>
                    <kbd>⌘K</kbd>
                </button>
                <HlButton variant="primary" @click="emit('openCreate')">发帖</HlButton>
                <span class="hl-dock-sep" aria-hidden="true" />
                <RouterLink to="/notifications" class="hl-nav-action" aria-label="通知">
                    <HlIcon name="bell" :size="20" />
                    <HlBadge :count="unreadNoticeCount" />
                </RouterLink>
                <RouterLink to="/chat" class="hl-nav-action" aria-label="私信">
                    <HlIcon name="mail" :size="19" />
                    <HlBadge :count="unreadChatCount" />
                </RouterLink>
                <span class="hl-dock-sep" aria-hidden="true" />
                <button
                    type="button"
                    class="hl-nav-action"
                    :aria-label="currentTheme === 'dark' ? '切换浅色模式' : '切换深色模式'"
                    @click="toggleTheme()"
                >
                    <HlIcon :name="currentTheme === 'dark' ? 'sun' : 'moon'" :size="20" />
                </button>
                <RouterLink
                    v-if="meshUser?.usertype === 1"
                    to="/admin"
                    class="hl-nav-action hl-dock-admin"
                    aria-label="管理后台"
                    title="管理后台"
                >
                    <HlIcon name="shield" :size="19" />
                </RouterLink>
                <RouterLink v-if="meshUser" to="/profile/info" class="hl-dock-avatar" aria-label="个人主页">
                    <HlAvatar :src="meshUser.avatar" :name="meshUser.nickname" :size="32" />
                </RouterLink>
                <HlButton v-else variant="secondary" @click="authDialog = 'login'">登录</HlButton>
            </div>
        </div>
    </header>
</template>

<style scoped>
.hl-tram-dock-wrap {
    position: sticky;
    top: 0;
    z-index: var(--hl-z-dock);
    height: var(--hl-dock-height);
    border-bottom: 1px solid var(--hl-stroke);
    background: var(--hl-surface);
}

.hl-tram-dock {
    display: flex;
    align-items: center;
    gap: 36px;
    height: 100%;
    max-width: var(--hl-max-width);
    margin: 0 auto;
    padding: 0 24px;
}

.hl-dock-nav {
    display: flex;
    height: var(--hl-dock-height);
    align-self: flex-start;
    gap: 20px;
}

.hl-nav-tab {
    padding: 0 4px;
}

.hl-dock-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
}

.hl-dock-sep {
    width: 1px;
    height: 20px;
    margin: 0 6px;
    background: var(--hl-stroke);
}

.hl-dock-avatar {
    display: flex;
    border-radius: 50%;
}

@media (min-width: 1180px) {
    .hl-nav-action.hl-dock-search {
        justify-content: flex-start;
        gap: 8px;
        width: clamp(220px, 20vw, 280px);
        margin-right: 12px;
        padding: 0 10px;
        border: 1px solid var(--hl-stroke);
        background: var(--hl-surface-sunken);
        color: var(--hl-ink-3);
        font-size: var(--hl-text-sm);
    }

    .hl-dock-search:hover {
        border-color: var(--hl-control-border);
    }

    .hl-dock-search kbd {
        margin-left: auto;
        font: inherit;
        font-size: var(--hl-text-xs);
    }
}

@media (max-width: 1179.98px) {
    .hl-tram-dock { gap: 20px; }
    .hl-dock-nav { gap: 12px; }
    .hl-dock-search span,
    .hl-dock-search kbd {
        display: none;
    }
}
</style>
