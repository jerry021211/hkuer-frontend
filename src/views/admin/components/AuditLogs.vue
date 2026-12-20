<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { HlButton, HlIcon, HlSelect, HlSkeleton, HlState, toast } from '@/design'
import { formatAdminTime, getAuditLogs, type AuditLogItem } from '@/api/console'
import AdminPagination from './AdminPagination.vue'

const targetType = ref('')
const page = ref(1)
const pageSize = 20
const total = ref(0)
const logs = ref<AuditLogItem[]>([])
const loading = ref(false)

const TYPE_OPTIONS = [
  { value: '', label: '全部对象类型' },
  { value: 'post', label: '帖子' },
  { value: 'answer', label: '问答回答' },
  { value: 'comment', label: '评论' },
  { value: 'review', label: '课程评价' },
  { value: 'material', label: '课程资料' },
  { value: 'group', label: '学习小组' },
  { value: 'course', label: '课程' },
  { value: 'announcement', label: '公告' },
  { value: 'report', label: '举报' },
  { value: 'appeal', label: '申诉' }
]

const TYPE_LABELS = Object.fromEntries(TYPE_OPTIONS.filter((o) => o.value).map((o) => [o.value, o.label]))

async function load() {
  loading.value = true
  try {
    const res = await getAuditLogs({
      targetType: targetType.value || undefined,
      current: page.value,
      size: pageSize
    })
    logs.value = res.records || []
    total.value = res.total || 0
  } catch (e) {
    toast.error((e as Error).message || '加载审计日志失败')
    logs.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

watch(targetType, () => {
  page.value = 1
  load()
})

function onPageChange(next: number) {
  page.value = next
  load()
}

onMounted(load)
</script>

<template>
  <section class="admin-page">
    <header class="admin-page__head">
      <div>
        <h1 class="admin-page__title">治理审计日志</h1>
        <p class="admin-page__sub">记录管理员每一次审核裁决、内容上下架、举报处置与申诉复核</p>
      </div>
      <div class="admin-page__actions">
        <div style="width: 170px">
          <HlSelect v-model="targetType" :options="TYPE_OPTIONS" />
        </div>
        <HlButton variant="secondary" size="sm" :disabled="loading" @click="load">
          <HlIcon name="refresh" :size="15" />
          刷新
        </HlButton>
      </div>
    </header>

    <section class="admin-table-card">
      <div class="admin-table-card__head">
        <h2 class="admin-table-card__title">操作记录</h2>
        <span class="admin-table-card__meta hl-numeric">共 {{ total }} 条</span>
      </div>

      <HlSkeleton v-if="loading && !logs.length" height="180px" style="margin: 16px" />
      <HlState
        v-else-if="!logs.length"
        kind="empty"
        title="暂无审计日志"
        description="产生内容审核、上下架或举报申诉处理记录后将自动归档在此。"
      />
      <div v-else class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>时间</th>
              <th>操作管理员</th>
              <th>对象类型</th>
              <th>对象 ID</th>
              <th>状态变更</th>
              <th>处理理由</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in logs" :key="item.id">
              <td class="admin-cell-mono">{{ formatAdminTime(item.createdAt) }}</td>
              <td>
                <div class="admin-cell-primary">{{ item.actorNickname || '管理员' }}</div>
                <span class="admin-cell-sub admin-cell-mono">{{ item.actorId }}</span>
              </td>
              <td>
                <span class="admin-pill admin-pill--neutral">
                  {{ TYPE_LABELS[item.targetType] || item.targetType }}
                </span>
              </td>
              <td class="admin-cell-mono">#{{ item.targetId }}</td>
              <td class="admin-cell-mono">{{ item.previousStatus }} → {{ item.newStatus }}</td>
              <td :title="item.reason">{{ item.reason }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <AdminPagination :page="page" :page-size="pageSize" :total="total" :loading="loading" @change="onPageChange" />
    </section>
  </section>
</template>
