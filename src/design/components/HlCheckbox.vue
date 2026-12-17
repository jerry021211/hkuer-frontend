<script setup lang="ts">
import HlIcon from './HlIcon.vue'

const props = withDefaults(
    defineProps<{
        modelValue: boolean
        label?: string
        disabled?: boolean
    }>(),
    {
        disabled: false
    }
)

const emit = defineEmits<{
    'update:modelValue': [value: boolean]
}>()
</script>

<template>
    <label class="hl-checkbox" :class="{ 'is-disabled': props.disabled }">
        <input
            type="checkbox"
            class="hl-sr-only"
            :checked="props.modelValue"
            :disabled="props.disabled"
            @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
        />
        <span class="hl-checkbox__box" :class="{ 'is-checked': props.modelValue }">
            <HlIcon v-if="props.modelValue" name="check" :size="13" :stroke-width="2.6" />
        </span>
        <span v-if="props.label" class="hl-checkbox__label">{{ props.label }}</span>
    </label>
</template>

<style scoped>
.hl-checkbox {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 36px;
    cursor: pointer;
    user-select: none;
}

.hl-checkbox.is-disabled {
    opacity: 0.55;
    cursor: not-allowed;
}

.hl-checkbox__box {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: 6px;
    border: 1px solid var(--hl-control-border);
    background: var(--hl-surface);
    color: var(--hl-on-primary);
    transition: background-color var(--hl-dur-press) var(--hl-ease-out);
}

.hl-checkbox__box.is-checked {
    border-color: var(--hl-accent);
    background: var(--hl-accent);
}

.hl-checkbox input:focus-visible + .hl-checkbox__box {
    box-shadow: var(--hl-focus-ring);
}

.hl-checkbox__label {
    font-size: var(--hl-text-sm);
    font-weight: 500;
    color: var(--hl-ink);
}
</style>
