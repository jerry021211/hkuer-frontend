<script setup lang="ts">
import type { LineKey } from '../lines'

const props = withDefaults(
    defineProps<{
        line?: LineKey
        variant?: 'default' | 'tile' | 'bubble' | 'keycard'
        interactive?: boolean
        filled?: boolean
    }>(),
    {
        variant: 'default',
        interactive: false,
        filled: false
    }
)
</script>

<template>
    <article
        class="hl-card"
        :class="[
            `hl-card--${props.variant}`,
            { 'hl-card--interactive': props.interactive, 'hl-card--filled': props.filled }
        ]"
        :data-line="props.line"
    >
        <slot />
    </article>
</template>

<style scoped>
.hl-card {
    position: relative;
    border-radius: var(--hl-radius-card);
    border: var(--hl-card-border);
    background: var(--hl-surface);
    color: var(--hl-ink);
    padding: var(--hl-space-4);
    box-shadow: none;
}

.hl-card--tile {
    padding: var(--hl-space-5);
}

.hl-card--filled {
    background: var(--hl-surface-sunken);
}

.hl-card--interactive {
    cursor: pointer;
    transition: border-color var(--hl-dur-press), background-color var(--hl-dur-press);
}

@media (hover: hover) {
    .hl-card--interactive:hover {
        border-color: var(--hl-stroke-strong);
        background: var(--hl-canvas);
    }
}
</style>
