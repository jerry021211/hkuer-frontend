<script setup lang="ts">
import type { LineKey } from '../lines'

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
            { 'hl-chip--active': props.active, 'hl-chip--interactive': props.interactive }
        ]"
        :data-line="props.line"
    >
        <slot />
    </span>
</template>

<style scoped>
.hl-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 26px;
    padding: 0 10px;
    border-radius: var(--hl-radius-sm);
    font-size: var(--hl-text-sm);
    font-weight: 500;
    white-space: nowrap;
    background: var(--hl-surface-sunken);
    color: var(--hl-ink-2);
    transition: background-color var(--hl-dur-press), color var(--hl-dur-press);
}

.hl-chip--soft {
    background: var(--hl-line-soft);
    color: var(--hl-line-text);
}

.hl-chip--sun {
    background: var(--hl-sun-soft);
    color: var(--hl-sun-text);
}

.hl-chip--active {
    background: var(--hl-accent-soft);
    color: var(--hl-accent-text);
    border: 1px solid color-mix(in srgb, var(--hl-accent) 20%, transparent);
    padding: 0 9px;
}

.hl-chip--interactive {
    cursor: pointer;
}

.hl-chip--interactive:hover {
    color: var(--hl-ink);
}
</style>
