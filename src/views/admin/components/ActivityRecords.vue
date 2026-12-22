<script setup lang="ts">
import { ref, watch } from 'vue'
import { HlSegmented, HlSkeleton, HlState } from '@/design'
import { adminActivities, type Activity, type ActivityMember, type ActivityOperation } from '@/mesh/activity-api'
import AdminPagination from './AdminPagination.vue'
import { hkTime } from './activityAdmin'

const props = defineProps<{ activity: Activity, panel: 'members' | 'history' }>()
const actions: Record<ActivityOperation['action'], string> = {
  CREATE: '创建草稿', EDIT: '编辑活动', PUBLISH: '发布活动', STOP: '提前停报',
  CANCEL_ACTIVITY: '取消活动', REGISTER: '报名', CANCEL_REGISTRATION: '退出报名'
}
const filters = [
  { label: '全部', value: '' }, { label: '已报名', value: 'CONFIRMED' }, { label: '已退出', value: 'CANCELLED' }
]
const status = ref<ActivityMember['status'] | ''>('')
const size = 10
const page = ref(1)
const total = ref(0)
const members = ref<ActivityMember[]>([])
const operations = ref<ActivityOperation[]>([])
const loading = ref(false)
const error = ref('')
let sequence = 0

async function load(next: number) {
  const token = ++sequence
  loading.value = true
  error.value = ''
  page.value = next
  const params = { current: next, size }
  try {
    if (props.panel === 'members') {
      const res = await adminActivities.registrations(props.activity.id, { ...params, status: status.value })
      if (token !== sequence) return
      members.value = res.records
      total.value = res.total
    } else {
      const res = await adminActivities.operations(props.activity.id, params)
      if (token !== sequence) return
      operations.value = res.records
      total.value = res.total
    }
    if (next > 1 && total.value <= (next - 1) * size) await load(1)
  } catch (e) {
    if (token === sequence) error.value = (e as Error).message || '加载失败'
  } finally {
    if (token === sequence) loading.value = false
  }
}

watch([status, () => props.panel, () => props.activity.id], () => load(1), { immediate: true })
</script>

<template>
  <div class="records">
    <div v-if="panel === 'members'" class="admin-toolbar">
      <HlSegmented v-model="status" :options="filters" aria-label="报名状态" />
      <span v-if="activity.status === 'CANCELLED'" class="admin-cell-sub">活动已取消，以下为归档名单</span>
    </div>
    <HlSkeleton v-if="loading" height="160px" />
    <HlState v-else-if="error" kind="error" :description="error" action-label="重新加载" @action="load(page)" />
    <p v-else-if="!total" class="empty">{{ panel === 'members' ? '暂无符合条件的报名记录' : '暂无操作记录' }}</p>
    <template v-else>
      <ul v-if="panel === 'members'" aria-label="报名名单">
        <li v-for="entry in members" :key="entry.id">
          <div>
            <strong>{{ entry.nickname || '未设置昵称' }}</strong>
            <span class="admin-cell-sub">报名编号 {{ entry.id }}</span>
            <span class="admin-cell-sub">报名于 {{ hkTime(entry.confirmedAt) }}</span>
            <span v-if="entry.cancelledAt" class="admin-cell-sub">退出于 {{ hkTime(entry.cancelledAt) }}</span>
          </div>
          <span class="admin-pill" :class="entry.status === 'CANCELLED' || activity.status === 'CANCELLED' ? 'admin-pill--neutral' : 'admin-pill--ok'">
            {{ entry.status === 'CANCELLED' ? '已退出' : activity.status === 'CANCELLED' ? '活动已取消' : '已报名' }}
          </span>
        </li>
      </ul>
      <ul v-else aria-label="操作记录">
        <li v-for="op in operations" :key="op.id">
          <div>
            <strong>{{ actions[op.action] || op.action }}</strong>
            <span class="admin-cell-sub">操作人 {{ op.actorId }} · 版本 {{ op.version }}</span>
            <span v-if="op.reason" class="reason">{{ op.reason }}</span>
          </div>
          <time :datetime="op.createdAt">{{ hkTime(op.createdAt) }}</time>
        </li>
      </ul>
      <AdminPagination :page="page" :page-size="size" :total="total" @change="load" />
    </template>
  </div>
</template>

<style scoped>
.records { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); }
ul { list-style: none; padding: 0; margin: 0; }
li { display: flex; justify-content: space-between; align-items: baseline; gap: 14px; padding: 12px 0; overflow-wrap: anywhere; }
li + li { border-top: 1px solid var(--hl-stroke); }
time, .empty { font-size: var(--hl-text-sm); color: var(--hl-ink-3); text-align: center; }
time { flex-shrink: 0; font-variant-numeric: tabular-nums; }
.reason { display: block; margin-top: 6px; white-space: pre-wrap; font-size: var(--hl-text-sm); }
.records :deep(.admin-pager) { padding-inline: 0; }
.records :deep(.admin-pager__controls) { flex-wrap: wrap; }
@media (max-width: 510px) {
  .records :deep(.admin-pager__pages) { display: none; }
}
</style>
