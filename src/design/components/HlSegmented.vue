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
    gap: 6px;
    max-width: 100%;
    overflow-x: auto;
    padding: 4px;
    border-radius: var(--hl-radius-pill);
    border: var(--hl-sticker-border);
    background: var(--hl-surface);
    scrollbar-width: none;
}

.hl-segmented::-webkit-scrollbar {
    display: none;
}

.hl-segmented__item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 34px;
    padding: 0 14px;
    border: 1.5px solid transparent;
    border-radius: var(--hl-radius-pill);
    background: transparent;
    color: var(--hl-ink-2);
    font-size: var(--hl-text-sm);
    font-weight: 800;
    cursor: pointer;
    white-space: nowrap;
    transition:
        background-color var(--hl-dur-state) var(--hl-ease-out),
        color var(--hl-dur-state) var(--hl-ease-out),
        transform var(--hl-dur-press) var(--hl-ease-out);
}

.hl-segmented__item:hover:not(.is-active) {
    color: var(--hl-ink);
    background: var(--hl-surface-sunken);
}

.hl-segmented__item.is-active {
    background: var(--hl-line-fill);
    color: var(--hl-line-on-fill);
    border: var(--hl-sticker-border);
    box-shadow: var(--hl-shadow-pop-sm);
}

.hl-segmented__dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--hl-line-fill);
    border: 1px solid var(--hl-ink);
}

.hl-segmented__item.is-active .hl-segmented__dot {
    background: var(--hl-line-on-fill);
    border-color: transparent;
}

.hl-segmented__badge {
    font-size: 11px;
    padding: 1px 6px;
    border-radius: var(--hl-radius-pill);
    background: var(--hl-surface-sunken);
    color: var(--hl-ink);
}

@media (max-width: 1023.98px) {
    .hl-segmented__item {
        min-height: 38px;
        padding: 0 16px;
    }
}
</style>
