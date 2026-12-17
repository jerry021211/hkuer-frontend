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
}
</style>
