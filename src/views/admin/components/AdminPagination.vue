<script setup lang="ts">
import { computed } from 'vue'
import { HlButton } from '@/design'

const props = defineProps<{
  page: number
  pageSize: number
  total: number
  loading?: boolean
}>()

const emit = defineEmits<{
  change: [page: number]
}>()

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const startRow = computed(() => (props.total === 0 ? 0 : (props.page - 1) * props.pageSize + 1))
const endRow = computed(() => Math.min(props.page * props.pageSize, props.total))

const visiblePages = computed(() => {
  const max = 5
  let start = Math.max(1, props.page - Math.floor(max / 2))
  const end = Math.min(totalPages.value, start + max - 1)
  if (end - start < max - 1) {
    start = Math.max(1, end - max + 1)
  }
  const pages: number[] = []
  for (let i = start; i <= end; i++) pages.push(i)
  return pages
})
</script>

<template>
  <div v-if="props.total > 0" class="admin-pager">
    <span class="admin-pager__info hl-numeric">
      第 {{ startRow }}–{{ endRow }} 条，共 {{ props.total }} 条
    </span>
    <div class="admin-pager__controls">
      <HlButton
        size="sm"
        variant="secondary"
        :disabled="props.loading || props.page <= 1"
        @click="emit('change', props.page - 1)"
      >
        上一页
      </HlButton>
      <div class="admin-pager__pages">
        <button
          v-for="p in visiblePages"
          :key="p"
          type="button"
          class="admin-pager__num hl-numeric"
          :class="{ 'is-active': p === props.page }"
          :disabled="props.loading"
          @click="emit('change', p)"
        >
          {{ p }}
        </button>
      </div>
      <HlButton
        size="sm"
        variant="secondary"
        :disabled="props.loading || props.page >= totalPages"
        @click="emit('change', props.page + 1)"
      >
        下一页
      </HlButton>
    </div>
  </div>
</template>

<style scoped>
.admin-pager {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-top: 1px solid var(--hl-stroke);
}

.admin-pager__info {
  font-size: var(--hl-text-sm);
  color: var(--hl-ink-3);
}

.admin-pager__controls {
  display: flex;
  align-items: center;
  gap: 6px;
}

.admin-pager__pages {
  display: flex;
  align-items: center;
  gap: 4px;
}

.admin-pager__num {
  min-width: 32px;
  height: 32px;
  padding: 0 8px;
  border-radius: var(--hl-radius-sm);
  border: 1px solid var(--hl-stroke);
  background: var(--hl-surface);
  color: var(--hl-ink-2);
  font-size: var(--hl-text-sm);
  cursor: pointer;
}

.admin-pager__num:hover:not(:disabled) {
  border-color: var(--hl-accent);
  color: var(--hl-accent-text);
}

.admin-pager__num.is-active {
  background: var(--hl-accent);
  border-color: var(--hl-accent);
  color: var(--hl-on-primary);
  font-weight: 600;
}
</style>
