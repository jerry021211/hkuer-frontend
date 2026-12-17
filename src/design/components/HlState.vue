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
    empty: { icon: 'empty', title: '暂无内容', desc: '还没有人发布相关内容' },
    error: { icon: 'zap', title: '加载失败', desc: '请检查网络后重试' },
    offline: { icon: 'zap', title: '当前处于离线状态', desc: '恢复网络连接后即可同步最新动态' },
    gated: { icon: 'shield', title: '登录后解锁完整互动', desc: '支持发帖、选课评价、私信与同问' }
}
</script>

<template>
    <div class="hl-state">
        <div class="hl-state__badge">
            <HlIcon :name="defaults[props.kind].icon" :size="24" />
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
    border-radius: var(--hl-radius-card);
    border: var(--hl-card-border);
    background: var(--hl-surface);
}

.hl-state__badge {
    color: var(--hl-ink-3);
}

.hl-state__title {
    margin: 0;
    font-size: var(--hl-text-lg);
    font-weight: 600;
    color: var(--hl-ink);
}

.hl-state__desc {
    margin: 0 0 6px;
    font-size: var(--hl-text-sm);
    color: var(--hl-ink-2);
}
</style>
