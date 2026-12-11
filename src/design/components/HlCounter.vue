<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'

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

const displayValue = ref(props.value)
let frameId = 0

const animateTo = (target: number) => {
    if (frameId) cancelAnimationFrame(frameId)
    const reduced =
        typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced || props.duration <= 0) {
        displayValue.value = target
        return
    }
    const start = displayValue.value
    const delta = target - start
    if (delta === 0) return
    const startedAt = performance.now()

    const step = (now: number) => {
        const progress = Math.min(1, (now - startedAt) / props.duration)
        const eased = 1 - Math.pow(1 - progress, 3)
        displayValue.value = Math.round(start + delta * eased)
        if (progress < 1) {
            frameId = requestAnimationFrame(step)
        }
    }
    frameId = requestAnimationFrame(step)
}

watch(
    () => props.value,
    (next) => animateTo(next),
    { immediate: true }
)

onBeforeUnmount(() => {
    if (frameId) cancelAnimationFrame(frameId)
})
</script>

<template>
    <span class="hl-mono">{{ props.format ? displayValue.toLocaleString('en-US') : displayValue }}</span>
</template>
