<script setup lang="ts">
import type { LineKey } from '../lines'

const props = withDefaults(
    defineProps<{
        line?: LineKey
        interactive?: boolean
    }>(),
    {
        line: 'market',
        interactive: false
    }
)
</script>

<template>
    <article
        class="hl-ticket"
        :class="{ 'hl-ticket--interactive': props.interactive }"
        :data-line="props.line"
    >
        <div class="hl-ticket__body">
            <slot />
        </div>
        <div v-if="$slots.stub" class="hl-ticket__stub">
            <slot name="stub" />
        </div>
    </article>
</template>

<style scoped>
.hl-ticket {
    position: relative;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-radius: var(--hl-radius-card);
    border: var(--hl-sticker-border);
    background: var(--hl-surface);
    color: var(--hl-ink);
    transition:
        transform var(--hl-dur-press) var(--hl-ease-out),
        box-shadow var(--hl-dur-press) var(--hl-ease-out);
}

.hl-ticket__body {
    padding: var(--hl-space-3);
    flex: 1;
}

.hl-ticket__stub {
    position: relative;
    padding: var(--hl-space-3);
    border-top: 2px dashed var(--hl-control-border);
    background: var(--hl-surface-sunken);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
}

.hl-ticket__stub::before,
.hl-ticket__stub::after {
    content: "";
    position: absolute;
    top: -8px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--hl-canvas);
    border: var(--hl-sticker-border);
}

.hl-ticket__stub::before {
    left: -8px;
}

.hl-ticket__stub::after {
    right: -8px;
}

.hl-ticket--interactive {
    cursor: pointer;
}

@media (hover: hover) {
    .hl-ticket--interactive:hover {
        transform: translate(-2px, -2px);
        box-shadow: 4px 4px 0 var(--hl-line-fill);
    }
}

@media (prefers-reduced-motion: reduce) {
    .hl-ticket--interactive:hover {
        transform: none;
    }
}
</style>
