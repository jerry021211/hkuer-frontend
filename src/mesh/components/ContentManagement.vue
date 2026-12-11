<script setup lang="ts">
import { ref } from 'vue'
import { HlButton, HlChip, HlConfirm, toast } from '@/design'
import { contentApi } from '../api'
import { postStatusText } from '../moderation'

const props = defineProps<{ id: string; status?: number }>()
const emit = defineEmits<{ changed: [] }>()
const busy = ref(false)
const confirming = ref(false)
async function remove() {
    if (busy.value) return
    busy.value = true
    try {
        await contentApi.remove(props.id)
        confirming.value = false
        toast.success('已删除')
        emit('changed')
    } catch (e) {
        toast.error((e as Error).message)
    } finally { busy.value = false }
}
</script>
<template>
    <div class="manage-post">
        <HlChip v-if="status !== undefined" variant="soft">{{ postStatusText(status) }}</HlChip>
        <RouterLink :to="'/moderation/' + id">审核状态</RouterLink>
        <RouterLink v-if="status !== 2" :to="'/edit/' + id">编辑</RouterLink>
        <HlButton size="sm" variant="ghost" @click="confirming = true">删除</HlButton>
        <HlConfirm :open="confirming" title="删除内容" message="确定删除这条内容？删除后无法恢复。" confirm-label="删除" danger
            :loading="busy" @confirm="remove" @cancel="confirming = false" />
    </div>
</template>
<style scoped>
.manage-post { display: flex; flex-wrap: wrap; align-items: center; gap: var(--hl-space-2); }
.manage-post a { display: inline-flex; align-items: center; min-height: 44px; min-width: 44px; color: var(--hl-line-text); font-size: var(--hl-text-sm); font-weight: 700; }
</style>
