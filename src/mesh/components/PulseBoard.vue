<script setup lang="ts">
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref } from 'vue'
import { HlButton, HlCard, HlCounter, HlIcon } from '@/design'
import type { HomeInfo } from '../api'

const props = defineProps<{ home?: HomeInfo }>()
const emit = defineEmits<{ refresh: [] }>()
const paused = ref(false)
const viewport = ref<HTMLElement>()
const text = ref<HTMLElement>()
const overflow = ref(false)
const titles = computed(() => props.home?.announcements.map(a => a.title).join('　·　') || '校园公告')
const moving = computed(() => overflow.value || (props.home?.announcements.length ?? 0) > 1)
let observer: ResizeObserver
function visibility() {
    if (document.visibilityState === 'visible') emit('refresh')
}
function listen() { document.addEventListener('visibilitychange', visibility) }
function stop() { document.removeEventListener('visibilitychange', visibility) }
onMounted(() => {
    listen()
    observer = new ResizeObserver(() => {
        overflow.value = text.value!.offsetWidth > viewport.value!.clientWidth
    })
    observer.observe(text.value!)
    observer.observe(viewport.value!)
})
onActivated(listen)
onDeactivated(stop)
onBeforeUnmount(() => { stop(); observer.disconnect() })
</script>
<template>
    <HlCard line="course" variant="tile" filled class="pulse">
        <header><strong class="hl-display">CAMPUS PULSE</strong><span class="live hl-mono">● LIVE</span></header>
        <div class="numbers hl-display">
            <span><HlCounter :value="home?.questionCount ?? 0" /> <small>问答</small></span>
            <span><HlCounter :value="home?.answerCount ?? 0" /> <small>回答</small></span>
        </div>
        <svg class="tram" viewBox="0 0 150 86" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round">
            <path d="M12 79h134M15 83h128M78 24l39-18m-6 0 9-3" />
            <g fill="var(--hl-qa-fill)">
                <rect x="18" y="25" width="119" height="47" rx="6" />
                <path d="M23 25l5-5h97l7 5z" />
            </g>
            <g fill="var(--hl-course-soft)">
                <path v-for="x in [25, 40, 55, 70, 85, 100, 115]" :key="x" :d="'M'+x+' 31h11v11h-11z'" />
                <path d="M25 48h12v21H25zM43 48h12v11H43zM61 48h12v11H61zM79 48h12v11H79zM97 48h12v11H97zM115 48h14v21h-14z" />
            </g>
            <path d="M19 45h117M38 66h76" />
            <g fill="var(--hl-ink)"><circle cx="42" cy="74" r="4" /><circle cx="112" cy="74" r="4" /></g>
        </svg>
        <div class="strip" :class="{ paused }">
            <RouterLink to="/announcements" class="announcement">
                <span ref="viewport" class="window">
                    <span class="track" :class="{ moving }">
                        <span ref="text">{{ titles }}</span><span v-if="moving" aria-hidden="true">{{ titles }}</span>
                    </span>
                </span>
            </RouterLink>
            <HlButton v-if="moving" size="sm" icon-only variant="sun" :aria-label="paused ? '播放公告' : '暂停公告'" @click="paused = !paused">
                <HlIcon :name="paused ? 'play' : 'pause'" />
            </HlButton>
        </div>
    </HlCard>
</template>
<style scoped>
.pulse { display: flex; flex-direction: column; overflow: hidden; min-width: 0; padding: 0; }
.pulse header, .numbers { display: flex; align-items: center; flex-wrap: wrap; gap: var(--hl-space-3); padding: var(--hl-space-5) var(--hl-space-5) 0; }
.pulse header { font-size: var(--hl-text-md); }
.live { background: var(--hl-primary-bg); color: var(--hl-on-primary); padding: var(--hl-space-1) var(--hl-space-2); border-radius: var(--hl-radius-pill); font-size: var(--hl-text-xs); }
.live::first-letter { color: var(--hl-life-fill); text-shadow: 0 0 var(--hl-space-2) var(--hl-life-fill); }
.numbers { align-items: baseline; font-size: clamp(var(--hl-text-2xl), 3vw, var(--hl-text-4xl)); padding-top: var(--hl-space-3); }
.numbers small { font: bold var(--hl-text-md) var(--hl-font-sans); }
.tram { width: 34%; max-width: 10rem; margin: auto var(--hl-space-4) 0 auto; color: var(--hl-qa-on-fill); }
.strip { display: flex; align-items: center; padding-inline: var(--hl-space-3); background: var(--hl-sun); color: var(--hl-on-sun); border-top: var(--hl-sticker-border); font-size: var(--hl-text-sm); font-weight: 700; }
.announcement { flex: 1; min-width: 0; padding-block: var(--hl-space-2); }
.window { display: block; overflow: hidden; }
.track { display: flex; width: max-content; white-space: nowrap; }
.moving { animation: hl-marquee-scroll 20s linear infinite; }
.moving > span { margin-right: var(--hl-space-7); }
.strip:is(:hover, :focus-within, .paused) .moving { animation-play-state: paused; }
@media (max-width: 1023.98px) {
    .announcement { min-height: 44px; display: grid; align-items: center; }
    .strip .hl-btn { min-width: 44px; }
}
@media (prefers-reduced-motion: reduce) {
    .track { animation: none; }
    .strip button, .track [aria-hidden] { display: none; }
}
</style>
