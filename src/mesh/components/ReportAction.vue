<script setup lang="ts">
import { ref } from 'vue'
import { HlButton, HlField, HlIcon, HlSheet, HlTextarea, toast } from '@/design'
import { api } from '@/utils/request'
import { requireSession } from '../session'
const props = withDefaults(defineProps<{ id: string; type?: string }>(), { type: 'POST' }),
    open = ref(false),
    reason = ref(''),
    busy = ref(false)
async function submit() {
    if (!reason.value.trim() || busy.value) return
    busy.value = true
    try {
        await api.post('/java/report/submit', { targetId: props.id, targetType: props.type, reason: reason.value })
        open.value = false
        reason.value = ''
        toast.success('举报已提交，管理员会尽快处理')
    } catch (e) {
        toast.error((e as Error).message)
    } finally {
        busy.value = false
    }
}
</script>
<template>
    <HlButton size="sm" variant="ghost" @click="requireSession() && (open = true)"><HlIcon name="shield" :size="16" />举报</HlButton>
    <HlSheet :open="open" title="举报内容" max-width="440px" :closable="!busy" @close="open = false">
        <HlField label="举报原因" for-id="report-reason" :counter="reason.length + ' / 500'">
            <HlTextarea id="report-reason" v-model="reason" :rows="4" :maxlength="500" placeholder="例如：垃圾广告、骚扰、违规内容…" />
        </HlField>
        <template #footer>
            <HlButton variant="secondary" :disabled="busy" @click="open = false">取消</HlButton>
            <HlButton variant="primary" :loading="busy" :disabled="!reason.trim()" @click="submit">提交举报</HlButton>
        </template>
    </HlSheet>
</template>
