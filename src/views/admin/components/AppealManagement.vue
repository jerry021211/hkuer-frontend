<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  HlButton,
  HlField,
  HlIcon,
  HlSegmented,
  HlSheet,
  HlSkeleton,
  HlState,
  HlTextarea,
  toast
} from '@/design'
import {
  formatAdminTime,
  getAppealCount,
  getAppealList,
  getPendingAppealCount,
  handleAppeal,
  resolvePostDetailPath,
  type AppealInfo
} from '@/api/console'
import AdminPagination from './AdminPagination.vue'
import { refreshAdminBadges } from '../adminState'

const totalCount = ref(0)
const pendingCount = ref(0)

const statusTab = ref('0')
const page = ref(1)
const pageSize = 10
const total = ref(0)
const appeals = ref<AppealInfo[]>([])
const loading = ref(false)

const sheetOpen = ref(false)
const activeAppeal = ref<AppealInfo | null>(null)
const decision = ref<'pass' | 'reject'>('pass')
const adminReply = ref('')
const submitting = ref(false)

const STATUS_TABS = computed(() => [
  { value: '0', label: '待处理', badge: pendingCount.value || undefined },
  { value: '1', label: '已通过' },
  { value: '2', label: '已驳回' },
  { value: 'all', label: '全部' }
])

function statusMeta(status: number) {
  if (status === 0) return { label: '待处理', cls: 'admin-pill--warn' }
  if (status === 1) return { label: '已通过', cls: 'admin-pill--ok' }
  return { label: '已驳回', cls: 'admin-pill--danger' }
}

async function fetchCounts() {
  const [all, pending] = await Promise.all([getAppealCount(), getPendingAppealCount()])
  totalCount.value = all
  pendingCount.value = pending
}

async function fetchList() {
  loading.value = true
  try {
    const res = await getAppealList({
      page: page.value,
      size: pageSize,
      status: statusTab.value === 'all' ? null : Number(statusTab.value)
    })
    appeals.value = res.records || []
    total.value = res.total || 0
  } catch (e) {
    toast.error((e as Error).message || '加载申诉列表失败')
    appeals.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

watch(statusTab, () => {
  page.value = 1
  fetchList()
})

function onPageChange(next: number) {
  page.value = next
  fetchList()
}

function openSheet(appeal: AppealInfo) {
  activeAppeal.value = appeal
  decision.value = 'pass'
  adminReply.value = ''
  sheetOpen.value = true
}

async function submitAudit() {
  if (!activeAppeal.value || submitting.value) return
  if (decision.value === 'reject' && !adminReply.value.trim()) {
    toast.error('驳回申诉时请填写管理员回复')
    return
  }
  submitting.value = true
  try {
    const msg = await handleAppeal({
      appealId: String(activeAppeal.value.id),
      pass: decision.value === 'pass',
      reply: adminReply.value.trim()
    })
    toast.success(msg || '申诉审核已完成')
    sheetOpen.value = false
    await Promise.all([fetchCounts(), fetchList(), refreshAdminBadges()])
  } catch (e) {
    toast.error((e as Error).message || '处理申诉失败')
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  fetchCounts()
  fetchList()
})
</script>

<template>
  <section class="admin-page">
    <header class="admin-page__head">
      <div>
        <h1 class="admin-page__title">申诉处理</h1>
        <p class="admin-page__sub hl-numeric">
          累计申诉 {{ totalCount }} 条 · 当前待处理 {{ pendingCount }} 条
        </p>
      </div>
      <div class="admin-page__actions">
        <HlButton variant="secondary" size="sm" :disabled="loading" @click="fetchCounts(); fetchList()">
          <HlIcon name="refresh" :size="15" />
          刷新
        </HlButton>
      </div>
    </header>

    <div class="admin-toolbar">
      <HlSegmented v-model="statusTab" :options="STATUS_TABS" aria-label="申诉状态筛选" />
    </div>

    <section class="admin-table-card">
      <div class="admin-table-card__head">
        <h2 class="admin-table-card__title">申诉列表</h2>
        <span class="admin-table-card__meta hl-numeric">共 {{ total }} 条</span>
      </div>

      <HlSkeleton v-if="loading && !appeals.length" height="180px" style="margin: 16px" />
      <HlState
        v-else-if="!appeals.length"
        kind="empty"
        title="暂无匹配的申诉记录"
        description="切换到其他状态可回看历史申诉审核记录。"
      />
      <div v-else class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>申诉帖子</th>
              <th>申诉用户</th>
              <th>申诉理由</th>
              <th>状态</th>
              <th>提交时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in appeals" :key="String(item.id)">
              <td>
                <div class="admin-cell-primary admin-cell-ellipsis" :title="item.postTitle || ''">
                  {{ item.postTitle || '帖子 #' + item.postId }}
                </div>
                <span class="admin-cell-sub admin-cell-mono">#{{ item.postId }}</span>
              </td>
              <td>
                <div class="admin-cell-primary">{{ item.userNickname || '用户' }}</div>
                <span class="admin-cell-sub admin-cell-mono">{{ item.userId }}</span>
              </td>
              <td>
                <div class="admin-cell-ellipsis" :title="item.reason">{{ item.reason }}</div>
              </td>
              <td>
                <span class="admin-pill" :class="statusMeta(item.status).cls">
                  {{ statusMeta(item.status).label }}
                </span>
              </td>
              <td class="admin-cell-mono">{{ formatAdminTime(item.createTime) }}</td>
              <td>
                <div class="admin-row-actions">
                  <HlButton
                    size="sm"
                    :variant="item.status === 0 ? 'primary' : 'secondary'"
                    @click="openSheet(item)"
                  >
                    {{ item.status === 0 ? '审核' : '详情' }}
                  </HlButton>
                  <RouterLink
                    :to="resolvePostDetailPath(item.postId, item.postKind)"
                    target="_blank"
                    class="admin-link"
                  >
                    查看帖子
                    <HlIcon name="externalLink" :size="13" />
                  </RouterLink>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <AdminPagination :page="page" :page-size="pageSize" :total="total" :loading="loading" @change="onPageChange" />
    </section>

    <HlSheet
      :open="sheetOpen"
      :title="activeAppeal?.status === 0 ? '审核申诉' : '申诉详情'"
      max-width="560px"
      :closable="!submitting"
      @close="sheetOpen = false"
    >
      <template v-if="activeAppeal">
        <div class="admin-kv">
          <div class="admin-kv__row">
            <span class="admin-kv__label">帖子标题</span>
            <span class="admin-kv__val">{{ activeAppeal.postTitle || '#' + activeAppeal.postId }}</span>
          </div>
          <div class="admin-kv__row">
            <span class="admin-kv__label">申诉人</span>
            <span class="admin-kv__val">{{ activeAppeal.userNickname || activeAppeal.userId }}</span>
          </div>
          <div class="admin-kv__row">
            <span class="admin-kv__label">申诉理由</span>
            <span class="admin-kv__val">{{ activeAppeal.reason }}</span>
          </div>
          <div class="admin-kv__row">
            <span class="admin-kv__label">提交时间</span>
            <span class="admin-kv__val admin-cell-mono">{{ formatAdminTime(activeAppeal.createTime) }}</span>
          </div>
          <div v-if="activeAppeal.status !== 0" class="admin-kv__row">
            <span class="admin-kv__label">审核结果</span>
            <span class="admin-kv__val">
              {{ statusMeta(activeAppeal.status).label }}
              <template v-if="activeAppeal.adminReply"> · {{ activeAppeal.adminReply }}</template>
            </span>
          </div>
        </div>

        <div v-if="activeAppeal.status === 0" class="admin-form">
          <HlField label="审核结论">
            <HlSegmented
              v-model="decision"
              :options="[
                { value: 'pass', label: '同意申诉（恢复公开）' },
                { value: 'reject', label: '驳回申诉（维持原判）' }
              ]"
            />
          </HlField>

          <HlField
            :label="decision === 'reject' ? '管理员回复（驳回必填）' : '管理员回复（选填，将保存并记录审计）'"
            for-id="appeal-reply"
            :required="decision === 'reject'"
          >
            <HlTextarea
              id="appeal-reply"
              v-model="adminReply"
              :rows="3"
              :maxlength="500"
              placeholder="请填写审核说明或回复..."
            />
          </HlField>
        </div>
      </template>

      <template #footer>
        <RouterLink
          v-if="activeAppeal"
          :to="'/moderation/' + activeAppeal.postId"
          target="_blank"
          class="admin-link"
          style="margin-right: auto"
        >
          审核状态页
          <HlIcon name="externalLink" :size="13" />
        </RouterLink>
        <HlButton variant="secondary" :disabled="submitting" @click="sheetOpen = false">
          {{ activeAppeal?.status === 0 ? '取消' : '关闭' }}
        </HlButton>
        <HlButton
          v-if="activeAppeal?.status === 0"
          :variant="decision === 'pass' ? 'primary' : 'danger'"
          :loading="submitting"
          @click="submitAudit"
        >
          确认审核
        </HlButton>
      </template>
    </HlSheet>
  </section>
</template>
