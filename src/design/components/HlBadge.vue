<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
    defineProps<{
        count?: number
        dot?: boolean
        max?: number
    }>(),
    {
        count: 0,
        dot: false,
        max: 99
    }
)

const label = computed(() => (props.count > props.max ? `${props.max}+` : String(props.count)))
</script>

<template>
    <span v-if="props.dot && props.count > 0" class="hl-badge hl-badge--dot" aria-hidden="true" />
    <span v-else-if="props.count > 0" class="hl-badge hl-badge--count hl-mono">{{ label }}</span>
</template>

<style scoped>
.hl-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--hl-sun);
    color: var(--hl-on-sun);
    border: var(--hl-sticker-border);
    font-weight: 900;
    line-height: 1;
}

.hl-badge--dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
}

.hl-badge--count {
    min-width: 20px;
    height: 20px;
    padding: 0 5px;
    border-radius: var(--hl-radius-pill);
    font-size: 11px;
}
</style>
