<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { LINES, type LineKey } from '../lines'
import { currentTheme, toggleTheme } from '../theme'
import { totalUnreadCount } from '../unread'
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

const condensed = ref(false)

const onScroll = () => {
    condensed.value = window.scrollY > 24
}

onMounted(() => {
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
})

onBeforeUnmount(() => {
    window.removeEventListener('scroll', onScroll)
})

const squareLines = LINES.filter((item) => item.zone === 'square')
const courseLines = LINES.filter((item) => item.zone === 'course')
const marketLines = LINES.filter((item) => item.zone === 'market')
</script>

<template>
    <header class="hl-tram-dock-wrap">
        <div class="hl-tram-dock" :class="{ 'is-condensed': condensed }">
            <RouterLink to="/home" class="hl-brand hl-tactile" aria-label="HKUmesh 首页">
                <span class="hl-brand__badge" aria-hidden="true">
                    <HlIcon name="tram" :size="16" />
                </span>
                <span class="hl-brand__word hl-display">HKUmesh</span>
            </RouterLink>

            <nav class="hl-dock-nav" aria-label="主线路导航">
                <div class="hl-dock-group">
                    <RouterLink
                        v-for="line in squareLines"
                        :key="line.key"
                        :to="line.route"
                        class="hl-dock-pill"
                        :class="{ 'is-active': props.activeLine === line.key && !props.activePath.startsWith('/chat') && !props.activePath.startsWith('/profile') }"
                        :data-line="line.key"
                    >
                        <span class="hl-dock-pill__dot" aria-hidden="true" />
                        <span>{{ line.label }}</span>
                    </RouterLink>
                </div>

                <span class="hl-dock-sep" aria-hidden="true" />

                <div class="hl-dock-group">
                    <RouterLink
                        v-for="line in courseLines"
                        :key="line.key"
                        :to="line.route"
                        class="hl-dock-pill"
                        :class="{ 'is-active': props.activeLine === line.key }"
                        :data-line="line.key"
                    >
                        <span class="hl-dock-pill__dot" aria-hidden="true" />
                        <span>{{ line.label }}</span>
                    </RouterLink>
                </div>

                <span class="hl-dock-sep" aria-hidden="true" />

                <div class="hl-dock-group">
                    <RouterLink
                        v-for="line in marketLines"
                        :key="line.key"
                        :to="line.route"
                        class="hl-dock-pill"
                        :class="{ 'is-active': props.activeLine === line.key }"
                        :data-line="line.key"
                    >
                        <span class="hl-dock-pill__dot" aria-hidden="true" />
                        <span>{{ line.label }}</span>
                    </RouterLink>
                </div>
            </nav>

            <div class="hl-dock-actions">
                <button
                    type="button"
                    class="hl-dock-search hl-tactile"
                    aria-label="全站搜索 (⌘K)"
                    @click="emit('openSearch')"
                >
                    <HlIcon name="search" :size="15" />
                    <span class="hl-dock-search__kbd hl-mono">⌘K</span>
                </button>

                <button
                    type="button"
                    class="hl-dock-fab hl-tactile"
                    aria-label="发布内容"
                    @click="emit('openCreate')"
                >
                    <HlIcon name="plus" :size="20" :stroke-width="2.4" />
                </button>

                <RouterLink to="/chat" class="hl-dock-icon-btn hl-tactile" aria-label="消息与通知">
                    <HlIcon name="bell" :size="18" />
                    <span v-if="totalUnreadCount > 0" class="hl-dock-icon-btn__badge">
                        <HlBadge :count="totalUnreadCount" />
                    </span>
                </RouterLink>

                <button
                    type="button"
                    class="hl-dock-icon-btn hl-tactile"
                    :aria-label="currentTheme === 'dark' ? '切换浅色 Sunlit Campus' : '切换深色 Neon Campus'"
                    @click="toggleTheme()"
                >
                    <HlIcon :name="currentTheme === 'dark' ? 'sun' : 'moon'" :size="18" />
                </button>

                <RouterLink v-if="meshUser" to="/profile/info" class="hl-dock-avatar hl-tactile" aria-label="我的通行证">
                    <HlAvatar :src="meshUser.avatar" :name="meshUser.nickname" :size="36" />
                </RouterLink>
                <button
                    v-else
                    type="button"
                    class="hl-dock-login hl-tactile"
                    @click="authDialog = 'login'"
                >
                    登录
                </button>
            </div>
        </div>
    </header>
</template>

<style scoped>
.hl-tram-dock-wrap {
    position: sticky;
    top: 0;
    z-index: var(--hl-z-dock);
    padding: 14px 20px 8px;
    pointer-events: none;
}

.hl-tram-dock {
    pointer-events: auto;
    max-width: var(--hl-max-width);
    margin: 0 auto;
    min-height: 62px;
    padding: 8px 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border-radius: var(--hl-radius-pill);
    border: var(--hl-sticker-border);
    background: var(--hl-surface);
    box-shadow: var(--hl-shadow-pop);
    transition: min-height var(--hl-dur-state) var(--hl-ease-out), padding var(--hl-dur-state) var(--hl-ease-out);
}

.hl-tram-dock.is-condensed {
    min-height: 52px;
    padding: 6px 12px;
}

.hl-brand {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px 4px 6px;
    border-radius: var(--hl-radius-pill);
    transform: rotate(-1.5deg);
}

.hl-brand:hover {
    transform: rotate(0deg) translateY(-1px);
}

.hl-brand__badge {
    width: 30px;
    height: 30px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    border: var(--hl-sticker-border);
    background: var(--hl-qa-fill);
    color: var(--hl-qa-on-fill);
}

.hl-brand__word {
    font-size: 18px;
    color: var(--hl-ink);
}

.hl-dock-nav {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

.hl-dock-group {
    display: flex;
    align-items: center;
    gap: 4px;
}

.hl-dock-sep {
    width: 1.5px;
    height: 20px;
    background: var(--hl-stroke);
}

.hl-dock-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 36px;
    padding: 0 13px;
    border-radius: var(--hl-radius-pill);
    border: 1.5px solid transparent;
    font-size: var(--hl-text-sm);
    font-weight: 800;
    color: var(--hl-ink-2);
    white-space: nowrap;
    transition:
        background-color var(--hl-dur-state) var(--hl-ease-out),
        color var(--hl-dur-state) var(--hl-ease-out),
        transform var(--hl-dur-press) var(--hl-ease-out);
}

.hl-dock-pill:hover:not(.is-active) {
    background: var(--hl-surface-sunken);
    color: var(--hl-ink);
}

.hl-dock-pill.is-active {
    background: var(--hl-line-fill);
    color: var(--hl-line-on-fill);
    border: var(--hl-sticker-border);
    box-shadow: var(--hl-shadow-pop-sm);
}

.hl-dock-pill__dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--hl-line-fill);
    border: 1px solid var(--hl-ink);
}

.hl-dock-pill.is-active .hl-dock-pill__dot {
    display: none;
}

.hl-dock-actions {
    display: flex;
    align-items: center;
    gap: 8px;
}

.hl-dock-search {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 36px;
    padding: 0 12px;
    border-radius: var(--hl-radius-pill);
    border: var(--hl-sticker-border);
    background: var(--hl-surface-sunken);
    color: var(--hl-ink-2);
    cursor: pointer;
}

.hl-dock-search__kbd {
    font-size: 12px;
    font-weight: 800;
    color: var(--hl-ink);
}

.hl-dock-fab {
    width: 40px;
    height: 40px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    border: var(--hl-sticker-border);
    background: var(--hl-fab-bg);
    color: var(--hl-fab-ink);
    box-shadow: var(--hl-shadow-pop-sm);
    cursor: pointer;
}

.hl-dock-icon-btn {
    position: relative;
    width: 38px;
    height: 38px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    border: var(--hl-sticker-border);
    background: var(--hl-surface);
    color: var(--hl-ink);
    cursor: pointer;
}

.hl-dock-icon-btn__badge {
    position: absolute;
    top: -6px;
    right: -6px;
}

.hl-dock-avatar {
    display: inline-flex;
    border-radius: 50%;
}

.hl-dock-login {
    height: 38px;
    padding: 0 16px;
    border-radius: var(--hl-radius-pill);
    border: var(--hl-sticker-border);
    background: var(--hl-primary-bg);
    color: var(--hl-on-primary);
    box-shadow: 3px 3px 0 var(--hl-primary-offset);
    font-size: var(--hl-text-sm);
    font-weight: 800;
    cursor: pointer;
}

@media (max-width: 1120px) {
    .hl-dock-pill {
        padding: 0 10px;
    }
    .hl-dock-search__kbd {
        display: none;
    }
}
</style>
