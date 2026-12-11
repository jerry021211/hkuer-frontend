<script setup lang="ts">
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
    <label class="hl-switch" :class="{ 'is-disabled': props.disabled }">
        <button
            type="button"
            role="switch"
            class="hl-switch__track"
            :class="{ 'is-on': props.modelValue }"
            :aria-checked="props.modelValue"
            :disabled="props.disabled"
            @click="emit('update:modelValue', !props.modelValue)"
        >
            <span class="hl-switch__thumb" />
        </button>
        <span v-if="props.label" class="hl-switch__label">{{ props.label }}</span>
    </label>
</template>

<style scoped>
.hl-switch {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
    user-select: none;
}

.hl-switch.is-disabled {
    opacity: 0.55;
    cursor: not-allowed;
}

.hl-switch__track {
    position: relative;
    width: 48px;
    height: 28px;
    padding: 0;
    border-radius: var(--hl-radius-pill);
    border: var(--hl-sticker-border);
    background: var(--hl-surface-sunken);
    cursor: inherit;
    transition: background-color var(--hl-dur-state) var(--hl-ease-out);
}

.hl-switch__track.is-on {
    background: var(--hl-line-fill);
}

.hl-switch__thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 21px;
    height: 21px;
    border-radius: 50%;
    background: var(--hl-surface);
    border: var(--hl-sticker-border);
    transition: transform var(--hl-dur-state) var(--hl-ease-spring);
}

.hl-switch__track.is-on .hl-switch__thumb {
    transform: translateX(20px);
}

.hl-switch__label {
    font-size: var(--hl-text-sm);
    font-weight: 700;
    color: var(--hl-ink);
}
</style>
