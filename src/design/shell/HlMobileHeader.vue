<script setup lang="ts">
import { computed } from 'vue'
import { LINES, type LineKey } from '../lines'
import { currentTheme, toggleTheme } from '../theme'
import { unreadNoticeCount } from '../unread'
import { meshUser } from '@/mesh/session'
import HlIcon from '../components/HlIcon.vue'
import HlBadge from '../components/HlBadge.vue'

const props = defineProps<{
    activeLine: LineKey
    activePath: string
}>()

const emit = defineEmits<{
    openSearch: []
}>()

const boards = LINES.filter((line) => line.zone !== 'course')
const showBoards = computed(() =>
    boards.some((line) => line.route === props.activePath) || props.activePath.startsWith('/tag/')
)
</script>

<template>
    <header class="hl-mobile-head">
        <div class="hl-mobile-head__bar">
            <RouterLink to="/home" class="hl-brand" aria-label="HKUloop 首页">
                <span class="hl-brand__badge" aria-hidden="true">H</span>
                HKUloop
            </RouterLink>
            <div class="hl-mobile-head__actions">
                <button type="button" class="hl-nav-action" aria-label="搜索" @click="emit('openSearch')">
                    <HlIcon name="search" :size="20" />
                </button>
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
                    class="hl-nav-action"
                    aria-label="管理后台"
                    title="管理后台"
                >
                    <HlIcon name="shield" :size="20" />
                </RouterLink>
                <RouterLink to="/notifications" class="hl-nav-action" aria-label="通知">
                    <HlIcon name="bell" :size="20" />
                    <HlBadge :count="unreadNoticeCount" />
                </RouterLink>
            </div>
        </div>

        <nav v-if="showBoards" class="hl-mobile-boards" aria-label="版块导航">
            <RouterLink
                v-for="line in boards"
                :key="line.key"
                :to="line.route"
                class="hl-nav-tab"
                :class="{ 'is-active': props.activeLine === line.key }"
            >
                {{ line.label }}
            </RouterLink>
        </nav>
    </header>
</template>

<style scoped>
.hl-mobile-head {
    position: sticky;
    top: 0;
    z-index: var(--hl-z-dock);
    padding-top: env(safe-area-inset-top, 0px);
    background: var(--hl-surface);
}

.hl-mobile-head__bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 48px;
    padding: 0 10px 0 16px;
    border-bottom: 1px solid var(--hl-stroke);
}

.hl-mobile-head__actions {
    display: flex;
}

.hl-mobile-head .hl-nav-action {
    width: 44px;
    height: 44px;
}

.hl-mobile-head .hl-badge {
    top: 2px;
    right: 0;
}

.hl-mobile-boards {
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
    height: 44px;
    border-bottom: 1px solid var(--hl-stroke);
}

.hl-nav-tab {
    flex: 1 0 52px;
}
</style>
