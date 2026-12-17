<script setup lang="ts">
export interface SelectOption {
    value: string
    label: string
}

const props = withDefaults(
    defineProps<{
        modelValue?: string | null
        options: SelectOption[]
        placeholder?: string
        disabled?: boolean
        id?: string
    }>(),
    {
        modelValue: '',
        disabled: false
    }
)

const emit = defineEmits<{
    'update:modelValue': [value: string]
}>()
</script>

<template>
    <select
        :id="props.id"
        class="hl-select"
        :value="props.modelValue ?? ''"
        :disabled="props.disabled"
        @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
    >
        <option v-if="props.placeholder" value="">{{ props.placeholder }}</option>
        <option v-for="option in props.options" :key="option.value" :value="option.value">
            {{ option.label }}
        </option>
    </select>
</template>

<style scoped>
.hl-select {
    width: 100%;
    height: 44px;
    padding: 10px 14px;
    border-radius: var(--hl-radius-md);
    border: 1px solid var(--hl-control-border);
    background: var(--hl-surface-sunken);
    color: var(--hl-ink);
    font-size: var(--hl-text-md);
    font-weight: 400;
    line-height: 1.4;
    cursor: pointer;
}

.hl-select:focus {
    outline: none;
    border-color: var(--hl-accent);
    box-shadow: var(--hl-focus-ring);
}
</style>
