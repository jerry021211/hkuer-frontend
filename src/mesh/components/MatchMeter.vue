<script setup lang="ts">
import { computed } from 'vue'
import { HlChip } from '@/design'

const props = withDefaults(defineProps<{ score?: number | null; reasons?: string[]; size?: 'sm' | 'md' }>(), { size: 'md' })
const percent = computed(() => props.score == null || !Number.isFinite(props.score)
    ? null : Math.max(0, Math.min(100, Math.round(props.score))))
</script>
<template>
    <div class="match-meter" :class="size">
        <svg v-if="percent !== null" viewBox="0 0 48 48" role="img" :aria-label="'匹配度 ' + percent + '%'">
            <circle cx="24" cy="24" r="20" fill="none" stroke="var(--hl-stroke)" stroke-width="4" />
            <circle class="arc" cx="24" cy="24" r="20" pathLength="100" fill="none" stroke="var(--hl-rental-fill)" stroke-width="4"
                stroke-dasharray="100" :stroke-dashoffset="100 - percent" transform="rotate(-90 24 24)" />
            <text x="24" y="24" text-anchor="middle" dominant-baseline="central" class="hl-mono">{{ percent }}%</text>
        </svg>
        <ol v-if="size === 'md' && reasons?.length" aria-label="匹配原因">
            <li v-for="(reason, i) in reasons" :key="i" :style="{ animationDelay: (i * 45) + 'ms' }">
                <HlChip variant="soft" line="rental">{{ reason }}</HlChip>
            </li>
        </ol>
    </div>
</template>
<style scoped>
.match-meter { display: flex; align-items: center; flex-wrap: wrap; gap: var(--hl-space-2); }
.match-meter svg { width: var(--hl-dock-height); flex-shrink: 0; }
.match-meter.sm svg { width: var(--hl-space-8); }
.arc { animation: fill-ring var(--hl-dur-celebrate) var(--hl-ease-out); transition: stroke-dashoffset var(--hl-dur-space) var(--hl-ease-out); }
@keyframes fill-ring { from { stroke-dashoffset: 100; } }
text { fill: var(--hl-ink); font-size: var(--hl-text-xs); font-weight: 800; }
ol { display: flex; flex: 1 1 10rem; flex-wrap: wrap; gap: var(--hl-space-1); list-style: none; margin: 0; padding: 0; }
li { max-width: 100%; animation: hl-fade-up var(--hl-dur-space) var(--hl-ease-out) backwards; }
li .hl-chip { white-space: normal; overflow-wrap: anywhere; }
@media (prefers-reduced-motion: reduce) { .arc, li { animation: none; transition: none; } }
</style>
