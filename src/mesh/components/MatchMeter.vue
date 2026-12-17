<script setup lang="ts">
import { computed } from 'vue'
const props = withDefaults(defineProps<{ score?: number | null; reasons?: string[]; size?: 'sm' | 'md' }>(), { size: 'md' })
const percent = computed(() => props.score == null || !Number.isFinite(props.score)
    ? null : Math.max(0, Math.min(100, Math.round(props.score))))
</script>
<template>
    <div class="match-meter" :class="size">
        <div v-if="percent !== null" class="score hl-numeric">
            契合度 {{ percent }}%
            <div class="track"><span :style="{ width: percent + '%' }"></span></div>
        </div>
        <span v-if="size === 'md' && reasons?.length">{{ reasons.join(' · ') }}</span>
    </div>
</template>

<style scoped>
.match-meter { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; font-size: 13px; color: var(--hl-ink-2); }
.score { width: 120px; }
.sm .score { width: 88px; font-size: 12px; }
.track { margin-top: 4px; height: 4px; background: var(--hl-surface-sunken); border-radius: 4px; }
.track span { display: block; height: 100%; background: var(--hl-accent); border-radius: inherit; }
</style>
