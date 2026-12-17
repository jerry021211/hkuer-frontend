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
    <HlSheet :open="props.open" title="选择发帖版块" max-width="480px" @close="emit('close')">
        <div class="hl-create-list">
            <button
                v-for="line in CREATABLE_LINES"
                :key="line.key"
                type="button"
                class="hl-create-row hl-tactile"
                :data-line="line.key"
                @click="pickLine(line)"
            >
                <span class="hl-minibus-tag">{{ line.label }}</span>
                <span class="hl-create-row__description">{{ line.tagline }}</span>
                <HlIcon name="chevronRight" :size="16" />
            </button>
        </div>
    </HlSheet>
</template>

<style scoped>
.hl-create-list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
}

.hl-create-row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    text-align: left;
    border-radius: var(--hl-radius-md);
    border: 1px solid var(--hl-stroke);
    background: var(--hl-surface);
    color: var(--hl-ink-3);
    cursor: pointer;
}

.hl-create-row:hover {
    border-color: var(--hl-stroke-strong);
    background: var(--hl-surface-sunken);
}

.hl-create-row .hl-minibus-tag {
    color: var(--hl-ink);
    font-size: var(--hl-text-md);
}

.hl-create-row__description {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--hl-text-sm);
    color: var(--hl-ink-2);
}
</style>
