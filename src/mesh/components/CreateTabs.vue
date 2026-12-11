<script setup lang="ts">
import { useRouter } from 'vue-router'
import { CREATABLE_LINES, HlSegmented } from '@/design'
defineProps<{ kind: string }>()
const router = useRouter()
const options = CREATABLE_LINES.map(line => ({
    value: line.key, line: line.key, label: line.key === 'rental' ? '租房/找房' : line.label
}))
</script>
<template>
    <nav class="composer-tabs" aria-label="发布类型">
        <HlSegmented :model-value="kind" :options="options" aria-label="发布类型" @update:model-value="router.push('/create/' + $event)" />
    </nav>
</template>
<style scoped>
.composer-tabs { min-width: 0; }
@media (max-width: 1023.98px) { .composer-tabs :deep(.hl-segmented__item) { min-height: 44px; } }
</style>
