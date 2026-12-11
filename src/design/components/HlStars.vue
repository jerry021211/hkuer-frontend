<script setup lang="ts">
const props = withDefaults(
    defineProps<{
        modelValue: number
        interactive?: boolean
        size?: number
    }>(),
    {
        interactive: false,
        size: 16
    }
)

const emit = defineEmits<{
    'update:modelValue': [value: number]
}>()

const stars = [1, 2, 3, 4, 5]
</script>

<template>
    <span class="hl-stars" :aria-label="`评分 ${props.modelValue.toFixed(1)} / 5`">
        <button
            v-for="star in stars"
            :key="star"
            type="button"
            class="hl-stars__btn"
            :class="{ 'is-filled': star <= Math.round(props.modelValue), 'is-interactive': props.interactive }"
            :disabled="!props.interactive"
            :aria-label="`${star} 星`"
            @click="props.interactive && emit('update:modelValue', star)"
        >
            <svg :width="props.size" :height="props.size" viewBox="0 0 24 24" aria-hidden="true">
                <path
                    d="m12 2 3.1 6.3 7 .9-5.1 5 1.2 7-6.2-3.3L5.8 21l1.2-7L2 9.2l6.9-.9Z"
                    :fill="star <= Math.round(props.modelValue) ? 'currentColor' : 'none'"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linejoin="round"
                />
            </svg>
        </button>
    </span>
</template>

<style scoped>
.hl-stars {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.hl-stars__btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--hl-ink-disabled);
}

.hl-stars__btn.is-filled {
    color: var(--hl-sun-text);
}

.hl-stars__btn.is-interactive {
    cursor: pointer;
    min-width: 28px;
    min-height: 28px;
}
</style>
