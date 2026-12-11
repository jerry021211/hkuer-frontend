<script setup lang="ts">
import { useRouter } from 'vue-router'
import { CREATABLE_LINES, type LineMeta } from '../lines'
import { requireSession } from '@/mesh/session'
import HlSheet from '../components/HlSheet.vue'
import HlIcon from '../components/HlIcon.vue'

const props = defineProps<{
    open: boolean
}>()

const emit = defineEmits<{
    close: []
}>()

const router = useRouter()

const pickLine = (line: LineMeta) => {
    emit('close')
    if (!line.createKind) return
    if (requireSession()) {
        void router.push(`/create/${line.createKind}`)
    }
}
</script>

<template>
    <HlSheet :open="props.open" title="发车到哪条线？" max-width="480px" @close="emit('close')">
        <div class="hl-create-grid">
            <button
                v-for="line in CREATABLE_LINES"
                :key="line.key"
                type="button"
                class="hl-create-sticker hl-tactile"
                :data-line="line.key"
                @click="pickLine(line)"
            >
                <span class="hl-create-sticker__icon">
                    <HlIcon :name="line.icon" :size="20" />
                </span>
                <span class="hl-create-sticker__copy">
                    <strong>{{ line.label }}</strong>
                    <small>{{ line.tagline }}</small>
                </span>
                <HlIcon name="chevronRight" :size="18" />
            </button>
        </div>
    </HlSheet>
</template>

<style scoped>
.hl-create-grid {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.hl-create-sticker {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 12px 14px;
    text-align: left;
    border-radius: var(--hl-radius-card);
    border: var(--hl-sticker-border);
    background: var(--hl-surface);
    color: var(--hl-ink);
    box-shadow: var(--hl-shadow-pop-sm);
    cursor: pointer;
}

.hl-create-sticker:hover {
    background: var(--hl-line-soft);
}

.hl-create-sticker__icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 14px;
    border: var(--hl-sticker-border);
    background: var(--hl-line-fill);
    color: var(--hl-line-on-fill);
}

.hl-create-sticker__copy {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.hl-create-sticker__copy strong {
    font-size: var(--hl-text-md);
    font-weight: 900;
}

.hl-create-sticker__copy small {
    font-size: var(--hl-text-xs);
    color: var(--hl-ink-2);
}
</style>
