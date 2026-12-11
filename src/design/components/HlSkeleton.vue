<script setup lang="ts">
const props = withDefaults(
    defineProps<{
        width?: string
        height?: string
        radius?: string
    }>(),
    {
        width: '100%',
        height: '18px',
        radius: 'var(--hl-radius-sm)'
    }
)
</script>

<template>
    <div
        class="hl-skeleton"
        :style="{ width: props.width, height: props.height, borderRadius: props.radius }"
        aria-hidden="true"
    />
</template>

<style scoped>
.hl-skeleton {
    background: var(--hl-surface-sunken);
    animation: hl-skeleton-pulse 1.3s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
    .hl-skeleton {
        animation: none;
    }
}
</style>
