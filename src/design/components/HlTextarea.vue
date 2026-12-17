<script setup lang="ts">
const props = withDefaults(
    defineProps<{
        modelValue?: string | null
        placeholder?: string
        rows?: number
        disabled?: boolean
        maxlength?: number
        id?: string
    }>(),
    {
        modelValue: '',
        rows: 4,
        disabled: false
    }
)

const emit = defineEmits<{
    'update:modelValue': [value: string]
}>()
</script>

<template>
    <textarea
        :id="props.id"
        class="hl-textarea"
        :rows="props.rows"
        :value="props.modelValue ?? ''"
        :placeholder="props.placeholder"
        :disabled="props.disabled"
        :maxlength="props.maxlength"
        @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
    />
</template>

<style scoped>
.hl-textarea {
    width: 100%;
    min-height: 96px;
    padding: 12px 14px;
    border-radius: var(--hl-radius-md);
    border: 1px solid var(--hl-control-border) !important;
    background: var(--hl-surface-sunken) !important;
    font-size: var(--hl-text-md);
    line-height: 1.55;
    color: var(--hl-ink) !important;
    resize: vertical;
    transition: border-color var(--hl-dur-state) var(--hl-ease-out), box-shadow var(--hl-dur-state) var(--hl-ease-out);
}

.hl-textarea::placeholder {
    color: var(--hl-ink-3);
}

.hl-textarea:focus {
    outline: none;
    border-color: var(--hl-accent) !important;
    box-shadow: var(--hl-focus-ring);
}
</style>
