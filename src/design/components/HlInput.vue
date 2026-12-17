<script setup lang="ts">
const props = withDefaults(
    defineProps<{
        modelValue?: string | number | null
        type?: string
        placeholder?: string
        disabled?: boolean
        maxlength?: number
        id?: string
        autocomplete?: string
    }>(),
    {
        modelValue: '',
        type: 'text',
        disabled: false
    }
)

const emit = defineEmits<{
    'update:modelValue': [value: string]
    keydown: [event: KeyboardEvent]
}>()
</script>

<template>
    <div class="hl-input-wrap">
        <slot name="prefix" />
        <input
            :id="props.id"
            class="hl-input"
            :type="props.type"
            :value="props.modelValue ?? ''"
            :placeholder="props.placeholder"
            :disabled="props.disabled"
            :maxlength="props.maxlength"
            :autocomplete="props.autocomplete"
            @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
            @keydown="emit('keydown', $event)"
        />
        <slot name="suffix" />
    </div>
</template>

<style scoped>
.hl-input-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 14px;
    border-radius: var(--hl-radius-md);
    border: 1px solid var(--hl-control-border);
    background: var(--hl-surface-sunken);
    transition: border-color var(--hl-dur-state) var(--hl-ease-out), box-shadow var(--hl-dur-state) var(--hl-ease-out);
}

.hl-input-wrap:focus-within {
    border-color: var(--hl-accent);
    box-shadow: var(--hl-focus-ring);
}

.hl-input {
    width: 100%;
    min-width: 0;
    border: 0 !important;
    outline: none !important;
    padding: 0 !important;
    box-shadow: none !important;
    background: transparent !important;
    font-size: var(--hl-text-md);
    color: var(--hl-ink);
}

.hl-input::placeholder {
    color: var(--hl-ink-3);
}

.hl-input:disabled {
    opacity: 0.55;
    cursor: not-allowed;
}
</style>
