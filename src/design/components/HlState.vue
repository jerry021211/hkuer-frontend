<script setup lang="ts">
import HlButton from './HlButton.vue'
import HlIcon from './HlIcon.vue'

const props = withDefaults(
    defineProps<{
        kind?: 'empty' | 'error' | 'offline' | 'gated'
        title?: string
        description?: string
        actionLabel?: string
    }>(),
    {
        kind: 'empty'
    }
)

const emit = defineEmits<{
    action: []
}>()

const defaults: Record<string, { icon: string; title: string; desc: string }> = {
    empty: { icon: 'tram', title: '这一站还没有内容', desc: '成为第一个发车的 HKUer 吧' },
    error: { icon: 'zap', title: '信号短暂中断', desc: '请检查网络后重试一次' },
    offline: { icon: 'zap', title: '当前处于离线状态', desc: '恢复网络连接后即可同步最新动态' },
    gated: { icon: 'shield', title: '登录后解锁完整互动', desc: '支持发帖、选课评价、私信与同问' }
}
</script>

<template>
    <div class="hl-state">
        <div class="hl-state__badge">
            <HlIcon :name="defaults[props.kind]?.icon || 'tram'" :size="26" />
        </div>
        <h3 class="hl-state__title">{{ props.title || defaults[props.kind]?.title }}</h3>
        <p class="hl-state__desc">{{ props.description || defaults[props.kind]?.desc }}</p>
        <HlButton v-if="props.actionLabel" variant="primary" @click="emit('action')">
            {{ props.actionLabel }}
        </HlButton>
        <slot />
    </div>
</template>

<style scoped>
.hl-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 10px;
    padding: 36px 20px;
    border-radius: var(--hl-radius-tile);
    border: 1.5px dashed var(--hl-control-border);
    background: var(--hl-surface);
}

.hl-state__badge {
    width: 56px;
    height: 56px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 18px;
    border: var(--hl-sticker-border);
    background: var(--hl-line-soft);
    color: var(--hl-ink);
    box-shadow: var(--hl-shadow-pop-sm);
}

.hl-state__title {
    margin: 4px 0 0;
    font-size: var(--hl-text-lg);
    font-weight: 900;
    color: var(--hl-ink);
}

.hl-state__desc {
    margin: 0 0 6px;
    font-size: var(--hl-text-sm);
    color: var(--hl-ink-2);
}
</style>
