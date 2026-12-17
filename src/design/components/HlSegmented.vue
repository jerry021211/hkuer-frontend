<script setup lang="ts">
import type { LineKey } from '../lines'

export interface SegmentedOption {
    value: string
    label: string
    line?: LineKey
    badge?: number | string
}

const props = defineProps<{
    modelValue: string
    options: SegmentedOption[]
    ariaLabel?: string
}>()

const emit = defineEmits<{
    'update:modelValue': [value: string]
}>()
</script>

<template>
    <div class="hl-segmented" role="tablist" :aria-label="props.ariaLabel || '切换分组'">
        <button
            v-for="option in props.options"
            :key="option.value"
            type="button"
            role="tab"
            class="hl-segmented__item"
            :class="{ 'is-active': option.value === props.modelValue }"
            :data-line="option.line"
            :aria-selected="option.value === props.modelValue"
            @click="emit('update:modelValue', option.value)"
        >
            <span v-if="option.line" class="hl-segmented__dot" aria-hidden="true" />
            <span>{{ option.label }}</span>
            <span v-if="option.badge !== undefined && option.badge !== ''" class="hl-segmented__badge hl-mono">
                {{ option.badge }}
            </span>
        </button>
    </div>
</template>

<style scoped>
.hl-segmented {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    max-width: 100%;
    overflow-x: auto;
    height: 32px;
    padding: 2px;
    border-radius: var(--hl-radius-md);
    background: var(--hl-surface-sunken);
    scrollbar-width: none;
}

.hl-segmented__item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 100%;
    padding: 0 12px;
    border: 1px solid transparent;
    border-radius: var(--hl-radius-sm);
    background: transparent;
    color: var(--hl-ink-2);
    font-size: var(--hl-text-sm);
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color var(--hl-dur-press), color var(--hl-dur-press);
}

.hl-segmented__item:hover {
    color: var(--hl-ink);
}

.hl-segmented__item.is-active {
    background: var(--hl-surface);
    color: var(--hl-ink);
    border-color: var(--hl-stroke);
}

.hl-segmented__dot {
    width: 8px;
    height: 8px;
    border-radius: 2px;
    background: var(--hl-line-fill);
}

.hl-segmented__badge {
    font-size: 11px;
    padding: 1px 6px;
    border-radius: var(--hl-radius-pill);
    background: var(--hl-surface-sunken);
    color: var(--hl-ink);
}
</style>
