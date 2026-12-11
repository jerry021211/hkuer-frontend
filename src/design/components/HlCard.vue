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
    transition:
        transform var(--hl-dur-press) var(--hl-ease-out),
        box-shadow var(--hl-dur-press) var(--hl-ease-out),
        border-color var(--hl-dur-state) var(--hl-ease-out);
}

.hl-card--tile {
    border-radius: var(--hl-radius-tile);
    border: var(--hl-sticker-border);
    box-shadow: var(--hl-shadow-pop);
    padding: var(--hl-space-5);
}

.hl-card--filled {
    background: var(--hl-line-fill);
    color: var(--hl-line-on-fill);
    border: var(--hl-sticker-border);
}

.hl-card--bubble {
    border-radius: var(--hl-radius-card) var(--hl-radius-card) var(--hl-radius-card) 6px;
}

.hl-card--keycard {
    overflow: hidden;
    padding-top: calc(var(--hl-space-4) + 6px);
}

.hl-card--keycard::before {
    content: "";
    position: absolute;
    inset: 0 0 auto 0;
    height: 8px;
    background: var(--hl-line-fill);
    border-bottom: var(--hl-sticker-border);
}

.hl-card--interactive {
    cursor: pointer;
}

@media (hover: hover) {
    .hl-card--interactive:hover {
        border-color: var(--hl-ink);
        transform: translate(-2px, -2px);
        box-shadow: 4px 4px 0 var(--hl-line-fill);
    }

    .hl-card--tile.hl-card--interactive:hover {
        box-shadow: var(--hl-shadow-pop-lg);
    }
}

.hl-card--interactive:active {
    transform: translate(1px, 1px);
}

@media (prefers-reduced-motion: reduce) {
    .hl-card--interactive:hover,
    .hl-card--interactive:active {
        transform: none;
    }
}
</style>
