<script setup lang="ts">
const props = defineProps<{
    label?: string
    hint?: string
    error?: string
    required?: boolean
    counter?: string
    forId?: string
}>()
</script>

<template>
    <div class="hl-field" :class="{ 'has-error': Boolean(props.error) }">
        <div v-if="props.label || props.counter" class="hl-field__head">
            <label v-if="props.label" class="hl-field__label" :for="props.forId">
                {{ props.label }}
                <span v-if="props.required" class="hl-field__req" aria-hidden="true">*</span>
            </label>
            <span v-if="props.counter" class="hl-field__counter hl-mono">{{ props.counter }}</span>
        </div>
        <slot />
        <p v-if="props.error" class="hl-field__error" role="alert">{{ props.error }}</p>
        <p v-else-if="props.hint" class="hl-field__hint">{{ props.hint }}</p>
    </div>
</template>

<style scoped>
.hl-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.hl-field__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
}

.hl-field__label {
    font-size: var(--hl-text-sm);
    font-weight: 800;
    color: var(--hl-ink);
}

.hl-field__req {
    color: var(--hl-danger-text);
    margin-left: 2px;
}

.hl-field__counter {
    font-size: var(--hl-text-xs);
    color: var(--hl-ink-3);
}

.hl-field__hint {
    margin: 0;
    font-size: var(--hl-text-xs);
    color: var(--hl-ink-3);
}

.hl-field__error {
    margin: 0;
    font-size: var(--hl-text-xs);
    font-weight: 700;
    color: var(--hl-danger-text);
}
</style>
