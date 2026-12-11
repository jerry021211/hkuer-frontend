<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
    defineProps<{
        src?: string | null
        name?: string | null
        size?: 24 | 32 | 36 | 40 | 56 | 72 | 96
        verified?: boolean
    }>(),
    {
        size: 36,
        verified: false
    }
)

const initials = computed(() => {
    const raw = (props.name || 'U').trim()
    return raw ? raw.slice(0, 1).toUpperCase() : 'U'
})
</script>

<template>
    <span
        class="hl-avatar"
        :class="{ 'is-verified': props.verified }"
        :style="{ width: `${props.size}px`, height: `${props.size}px`, fontSize: `${Math.max(11, Math.round(props.size * 0.42))}px` }"
    >
        <img v-if="props.src" :src="props.src" :alt="props.name || '头像'" class="hl-avatar__img" loading="lazy" />
        <span v-else class="hl-avatar__fallback">{{ initials }}</span>
    </span>
</template>

<style scoped>
.hl-avatar {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    border-radius: 50%;
    overflow: hidden;
    border: var(--hl-sticker-border);
    background: var(--hl-line-soft);
    color: var(--hl-ink);
    font-weight: 900;
    line-height: 1;
}

.hl-avatar.is-verified {
    box-shadow: 0 0 0 2px var(--hl-surface), 0 0 0 4px var(--hl-qa-fill);
}

.hl-avatar__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
}

.hl-avatar__fallback {
    user-select: none;
}
</style>
