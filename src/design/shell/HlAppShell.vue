<script lang="ts">
import { unreadChatCount, unreadNoticeCount } from '../unread'

export function useUnread() {
    return computed(() => [
        { value: '/chat', label: '私信', badge: unreadChatCount.value || undefined },
        { value: '/notifications', label: '通知', badge: unreadNoticeCount.value || undefined }
    ])
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { lineFromRoute } from '../lines'
import { useBreakpoint } from '../useBreakpoint'
import { refreshUnreadCounts, startUnreadTracking } from '../unread'
import { authDialog, loadSession, meshUser } from '@/mesh/session'
import AuthDialog from '@/mesh/components/AuthDialog.vue'
import HlTramDock from './HlTramDock.vue'
import HlMobileHeader from './HlMobileHeader.vue'
import HlMobileDock from './HlMobileDock.vue'
import HlCreateSheet from './HlCreateSheet.vue'
import HlCommandPalette from './HlCommandPalette.vue'
import HlToastHost from '../components/HlToastHost.vue'

const route = useRoute()
const { isMobile } = useBreakpoint()

const createSheetOpen = ref(false)
const commandPaletteOpen = ref(false)

const activeLine = computed(() => lineFromRoute(route))
const immersive = computed(() => route.path === '/courses/pk' || (isMobile.value && /^\/chat\/[^/]+$/.test(route.path)))
const cachedListViews = ['FeedPage', 'CommercePage', 'CoursesPage']

let stopUnread: (() => void) | null = null

const onKeydown = (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        commandPaletteOpen.value = !commandPaletteOpen.value
    }
}

onMounted(async () => {
    window.addEventListener('keydown', onKeydown)
    stopUnread = startUnreadTracking()
    try {
        await loadSession()
        await refreshUnreadCounts()
    } catch {}
})

onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown)
    stopUnread?.()
})

watch(
    () => route.path,
    (path) => {
        if (path === '/login' || path === '/register') {
            authDialog.value = path === '/register' ? 'register' : 'login'
        }
        if (path.startsWith('/chat') || path.startsWith('/notifications')) {
            void refreshUnreadCounts()
        }
    },
    { immediate: true }
)

watch(
    () => meshUser.value?.userId,
    () => {
        void refreshUnreadCounts()
    }
)
</script>

<template>
    <div
        class="hl-app"
        :class="{ creating: route.path.startsWith('/create/'), immersive, 'is-mobile': isMobile }"
        :data-line="activeLine"
    >
        <template v-if="!immersive">
            <HlTramDock
                v-if="!isMobile"
                :active-line="activeLine"
                :active-path="route.path"
                @open-create="createSheetOpen = true"
                @open-search="commandPaletteOpen = true"
            />
            <HlMobileHeader
                v-else
                :active-line="activeLine"
                :active-path="route.path"
                @open-search="commandPaletteOpen = true"
            />
        </template>

        <main
            class="hl-main"
            :class="{
                'question-main': route.path.startsWith('/question/')
            }"
        >
            <RouterView v-slot="{ Component }">
                <KeepAlive :include="cachedListViews" :max="4">
                    <component :is="Component" :key="route.path" />
                </KeepAlive>
            </RouterView>
        </main>

        <footer v-if="!immersive && !isMobile && !['/home', '/login', '/register'].includes(route.path)" class="hl-footer">
            <span>© {{ new Date().getFullYear() }} HKUloop</span>
            <span class="hl-footer__links">
                <RouterLink to="/announcements">公告</RouterLink>
                <RouterLink to="/about">关于</RouterLink>
                <RouterLink to="/app-guide">App 指南</RouterLink>
            </span>
        </footer>

        <HlMobileDock
            v-if="!immersive && isMobile"
            :active-line="activeLine"
            :active-path="route.path"
            @open-create="createSheetOpen = true"
        />

        <HlCreateSheet :open="createSheetOpen" @close="createSheetOpen = false" />
        <HlCommandPalette
            :open="commandPaletteOpen"
            @close="commandPaletteOpen = false"
            @open-create="createSheetOpen = true"
        />
        <HlToastHost />
        <AuthDialog />
    </div>
</template>

<style scoped>
.hl-main {
    width: 100%;
    max-width: var(--hl-max-width);
    margin: 0 auto;
    padding: 16px 20px 48px;
}

.hl-app.is-mobile .hl-main {
    padding: 12px 14px calc(var(--hl-tabbar-height) + 16px + env(safe-area-inset-bottom, 0px));
}

.hl-app.immersive .hl-main {
    max-width: 100%;
    padding: 0;
}

.hl-footer {
    max-width: var(--hl-max-width);
    margin: 0 auto;
    padding: 20px 24px 36px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    font-size: var(--hl-text-xs);
    font-weight: 400;
    color: var(--hl-ink-3);
}

.hl-footer__links {
    display: inline-flex;
    gap: 16px;
}

.hl-footer__links a:hover {
    color: var(--hl-ink);
}
</style>
