<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import HlButton from './HlButton.vue'

const props = withDefaults(
    defineProps<{
        loading?: boolean
        done?: boolean
        error?: string
    }>(),
    {
        loading: false,
        done: false,
        error: ''
    }
)

const emit = defineEmits<{
    load: []
}>()

const sentinel = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

onMounted(() => {
    if (typeof IntersectionObserver === 'undefined' || !sentinel.value) return
    observer = new IntersectionObserver(
        (entries) => {
            if (entries.some((entry) => entry.isIntersecting) && !props.loading && !props.done && !props.error) {
                emit('load')
            }
        },
        { rootMargin: '240px 0px' }
    )
    observer.observe(sentinel.value)
})

onBeforeUnmount(() => {
    observer?.disconnect()
})
</script>

<template>
    <div class="hl-infinite">
        <div ref="sentinel" class="hl-infinite__sentinel" aria-hidden="true" />
        <p v-if="props.error" class="hl-infinite__error">
            {{ props.error }}
            <HlButton size="sm" variant="secondary" @click="emit('load')">重试</HlButton>
        </p>
        <HlButton
            v-else-if="!props.done"
            size="sm"
            variant="secondary"
            :loading="props.loading"
            @click="emit('load')"
        >
            {{ props.loading ? '正在加载更多…' : '加载更多' }}
        </HlButton>
        <span v-else class="hl-infinite__end hl-mono">END OF LINE · 到底站啦</span>
    </div>
</template>

<style scoped>
.hl-infinite {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 20px 0 12px;
    gap: 8px;
}

.hl-infinite__sentinel {
    width: 100%;
    height: 1px;
}

.hl-infinite__error {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    color: var(--hl-danger-text);
    font-size: var(--hl-text-sm);
    font-weight: 700;
}

.hl-infinite__end {
    font-size: var(--hl-text-xs);
    font-weight: 700;
    color: var(--hl-ink-3);
    letter-spacing: 0.06em;
}
</style>
