<script setup lang="ts">
import { ref } from 'vue'
import HlIcon from './HlIcon.vue'

const props = withDefaults(
    defineProps<{
        src: string
        alt?: string
        ratio?: string
    }>(),
    {
        alt: '',
        ratio: '4 / 3'
    }
)

const loaded = ref(false)
const failed = ref(false)
</script>

<template>
    <div class="hl-image" :style="{ aspectRatio: props.ratio }">
        <div v-if="!loaded && !failed" class="hl-image__skeleton" aria-hidden="true" />
        <div v-if="failed" class="hl-image__fallback">
            <HlIcon name="image" :size="22" />
        </div>
        <img
            v-else
            :src="props.src"
            :alt="props.alt"
            class="hl-image__el"
            :class="{ 'is-loaded': loaded }"
            loading="lazy"
            @load="loaded = true"
            @error="failed = true"
        />
    </div>
</template>

<style scoped>
.hl-image {
    position: relative;
    width: 100%;
    overflow: hidden;
    border-radius: var(--hl-radius-md);
    background: var(--hl-surface-sunken);
    border: 1.5px solid var(--hl-stroke);
}

.hl-image__skeleton {
    position: absolute;
    inset: 0;
    background: var(--hl-surface-sunken);
    animation: hl-skeleton-pulse 1.4s ease-in-out infinite;
}

.hl-image__el {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    opacity: 0;
    transition: opacity var(--hl-dur-state) var(--hl-ease-out);
}

.hl-image__el.is-loaded {
    opacity: 1;
}

.hl-image__fallback {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--hl-ink-3);
}
</style>
