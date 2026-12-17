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
    border: var(--hl-card-border);
    background: var(--hl-surface);
    color: var(--hl-ink);
    transition: border-color var(--hl-dur-press);
}

.hl-ticket__body {
    padding: var(--hl-space-3);
    flex: 1;
}

.hl-ticket__stub {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px var(--hl-space-3);
    border-top: 1px solid var(--hl-stroke);
    color: var(--hl-ink-2);
    font-size: var(--hl-text-sm);
}

.hl-ticket--interactive {
    cursor: pointer;
}

.hl-ticket--interactive:hover {
    border-color: var(--hl-stroke-strong);
}
</style>
