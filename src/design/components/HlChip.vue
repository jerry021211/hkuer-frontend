<script setup lang="ts">
import { computed } from 'vue'
import { deterministicTilt, type LineKey } from '../lines'

const props = withDefaults(
    defineProps<{
        line?: LineKey
        active?: boolean
        variant?: 'sticker' | 'soft' | 'sun' | 'minibus'
        tiltSeed?: string
        interactive?: boolean
    }>(),
    {
        active: false,
        variant: 'sticker',
        interactive: false
    }
)

const tiltStyle = computed(() => {
    if (!props.tiltSeed) return undefined
    return { '--hl-tilt': `${deterministicTilt(props.tiltSeed, 2.2)}deg` }
})
</script>

<template>
    <span
        v-if="props.variant === 'minibus'"
        class="hl-minibus-tag"
        :data-line="props.line"
    >
        <span><slot /></span>
    </span>
    <span
        v-else
        class="hl-chip"
        :class="[
            `hl-chip--${props.variant}`,
            { 'hl-chip--active': props.active, 'hl-chip--interactive': props.interactive, 'hl-chip--tilted': Boolean(props.tiltSeed) }
        ]"
        :data-line="props.line"
        :style="tiltStyle"
    >
        <slot />
    </span>
</template>

<style scoped>
.hl-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 30px;
    padding: 4px 12px;
    border-radius: var(--hl-radius-pill);
    font-size: var(--hl-text-sm);
    font-weight: 700;
    line-height: 1.2;
    white-space: nowrap;
    transition: transform var(--hl-dur-press) var(--hl-ease-out), box-shadow var(--hl-dur-press) var(--hl-ease-out);
}

.hl-chip--sticker {
    background: var(--hl-surface);
    color: var(--hl-ink);
    border: var(--hl-sticker-border);
}

.hl-chip--sticker.hl-chip--active {
    background: var(--hl-line-fill);
    color: var(--hl-line-on-fill);
    box-shadow: var(--hl-shadow-pop-sm);
}

.hl-chip--soft {
    background: var(--hl-line-soft);
    color: var(--hl-line-text);
    border: 1.5px solid transparent;
}

.hl-chip--soft.hl-chip--active {
    background: var(--hl-line-fill);
    color: var(--hl-line-on-fill);
    border: var(--hl-sticker-border);
}

.hl-chip--sun {
    background: var(--hl-sun);
    color: var(--hl-on-sun);
    border: var(--hl-sticker-border);
}

.hl-chip--tilted {
    transform: rotate(var(--hl-tilt, 0deg));
}

.hl-chip--interactive {
    cursor: pointer;
}

@media (hover: hover) {
    .hl-chip--interactive:hover {
        transform: rotate(0deg) translateY(-2px);
        box-shadow: var(--hl-shadow-pop-sm);
    }
}

@media (max-width: 1023.98px) {
    .hl-chip--interactive {
        min-height: 38px;
        padding: 6px 14px;
    }
}

@media (prefers-reduced-motion: reduce) {
    .hl-chip--tilted,
    .hl-chip--interactive:hover {
        transform: none;
    }
}
</style>
