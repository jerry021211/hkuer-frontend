<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { LINE_MAP, LINES, zoneFromLine, type LineKey } from '../lines'
import { currentTheme, toggleTheme } from '../theme'
import { authDialog, meshUser } from '@/mesh/session'
import HlIcon from '../components/HlIcon.vue'
import HlAvatar from '../components/HlAvatar.vue'
import HlSegmented, { type SegmentedOption } from '../components/HlSegmented.vue'

const props = defineProps<{
    activeLine: LineKey
    activePath: string
}>()

const emit = defineEmits<{
    openSearch: []
}>()

const router = useRouter()

const activeZone = computed(() => zoneFromLine(props.activeLine))

const showLineSwitcher = computed(() => {
    const p = props.activePath
    return (
        p === '/home' ||
        p === '/jobs' ||
        p === '/life' ||
        p.startsWith('/tag/') ||
        p === '/marketplace' ||
        p === '/rental'
    )
})

const switcherOptions = computed<SegmentedOption[]>(() => {
    const zone = activeZone.value
    if (zone !== 'square' && zone !== 'market') return []
    return LINES.filter((item) => item.zone === zone).map((item) => ({
        value: item.key,
        label: item.label,
        line: item.key
    }))
})

const greeting = computed(() => {
    const hour = new Date().getHours()
    const prefix = hour < 11 ? '早晨' : hour < 14 ? '午安' : hour < 18 ? '下午好' : '晚安'
    const name = meshUser.value?.nickname
    return name ? `${prefix}，${name}` : `${prefix}，HKUer`
})

const onLineSwitch = (key: string) => {
    const target = LINE_MAP[key as LineKey]
    if (target) {
        void router.push(target.route)
    }
}
</script>

<template>
    <header class="hl-mobile-head">
        <div class="hl-mobile-head__bar">
            <RouterLink to="/home" class="hl-mobile-brand" aria-label="HKUmesh 首页">
                <span class="hl-mobile-brand__badge" aria-hidden="true">
                    <HlIcon name="tram" :size="16" />
                </span>
                <div class="hl-mobile-brand__text">
                    <span class="hl-mobile-brand__title hl-display">HKUmesh</span>
                    <span class="hl-mobile-brand__greet">{{ greeting }}</span>
                </div>
            </RouterLink>

            <div class="hl-mobile-head__actions">
                <button type="button" class="hl-mobile-btn" aria-label="搜索" @click="emit('openSearch')">
                    <HlIcon name="search" :size="18" />
                </button>
                <button
                    type="button"
                    class="hl-mobile-btn"
                    :aria-label="currentTheme === 'dark' ? '切换浅色模式' : '切换深色模式'"
                    @click="toggleTheme()"
                >
                    <HlIcon :name="currentTheme === 'dark' ? 'sun' : 'moon'" :size="18" />
                </button>
                <RouterLink v-if="meshUser" to="/profile/info" class="hl-mobile-avatar" aria-label="个人通行证">
                    <HlAvatar :src="meshUser.avatar" :name="meshUser.nickname" :size="36" />
                </RouterLink>
                <button v-else type="button" class="hl-mobile-login" @click="authDialog = 'login'">登录</button>
            </div>
        </div>

        <div v-if="showLineSwitcher && switcherOptions.length > 1" class="hl-mobile-switcher">
            <HlSegmented
                :model-value="props.activeLine"
                :options="switcherOptions"
                aria-label="切换线路"
                @update:model-value="onLineSwitch"
            />
        </div>
    </header>
</template>

<style scoped>
.hl-mobile-head {
    position: sticky;
    top: 0;
    z-index: var(--hl-z-dock);
    padding: calc(10px + env(safe-area-inset-top, 0px)) 14px 10px;
    background: var(--hl-canvas);
    border-bottom: 1.5px solid var(--hl-stroke);
}

.hl-mobile-head__bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
}

.hl-mobile-brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
}

.hl-mobile-brand__badge {
    width: 34px;
    height: 34px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 12px;
    border: var(--hl-sticker-border);
    background: var(--hl-line-fill);
    color: var(--hl-line-on-fill);
    box-shadow: var(--hl-shadow-pop-sm);
}

.hl-mobile-brand__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.hl-mobile-brand__title {
    font-size: 16px;
    line-height: 1.1;
    color: var(--hl-ink);
}

.hl-mobile-brand__greet {
    font-size: 11px;
    font-weight: 700;
    color: var(--hl-ink-3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.hl-mobile-head__actions {
    display: flex;
    align-items: center;
    gap: 8px;
}

.hl-mobile-btn {
    width: 44px;
    height: 44px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    border: var(--hl-sticker-border);
    background: var(--hl-surface);
    color: var(--hl-ink);
    cursor: pointer;
}

.hl-mobile-avatar {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 44px;
    min-height: 44px;
}

.hl-mobile-login {
    min-height: 40px;
    padding: 0 14px;
    border-radius: var(--hl-radius-pill);
    border: var(--hl-sticker-border);
    background: var(--hl-primary-bg);
    color: var(--hl-on-primary);
    box-shadow: 2px 2px 0 var(--hl-primary-offset);
    font-size: var(--hl-text-sm);
    font-weight: 800;
    cursor: pointer;
}

.hl-mobile-switcher {
    margin-top: 10px;
    display: flex;
    justify-content: center;
}
</style>
