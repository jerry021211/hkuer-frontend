<script setup lang="ts">
const props = withDefaults(
    defineProps<{
        value: number
        duration?: number
        format?: boolean
    }>(),
    {
        duration: 420,
        format: true
    }
)
</script>

<template>
    <span class="hl-numeric">{{ props.format ? props.value.toLocaleString('en-US') : props.value }}</span>
</template>
