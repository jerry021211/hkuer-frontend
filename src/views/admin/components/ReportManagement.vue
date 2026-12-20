<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  HlButton,
  HlCheckbox,
  HlField,
  HlIcon,
  HlInput,
  HlSegmented,
  HlSelect,
  HlSheet,
  HlSkeleton,
  HlState,
  HlTextarea,
  toast
} from '@/design'
import {
  formatAdminTime,
  getPendingReportCount,
  getReportCount,
  getReportList,
  handleReport,
  resolvePostDetailPath,
  type ReportInfo
} from '@/api/console'
import AdminPagination from './AdminPagination.vue'
import { refreshAdminBadges } from '../adminState'

const totalCount = ref(0)
const pendingCount = ref(0)

const statusTab = ref('0')
const targetTypeFilter = ref('')
const page = ref(1)
const pageSize = 10
const total = ref(0)
const reports = ref<ReportInfo[]>([])
const loading = ref(false)

const handleOpen = ref(false)
const activeReport = ref<ReportInfo | null>(null)
const handleStatus = ref<'1' | '2'>('1')
const handleNote = ref('')
const hideTarget = ref(true)
const enableMute = ref(false)
const muteDays = ref('3')
const submitting = ref(false)

const STATUS_TABS = computed(() => [
  { value: '0', label: '待处理', badge: pendingCount.value || undefined },
  { value: '1', label: '已处罚' },
  { value: '2', label: '已驳回' },
  { value: 'all', label: '全部' }
])

const TARGET_TYPE_OPTIONS = [
  { value: '', label: '全部目标类型' },
  { value: 'POST', label: '帖子' },
  { value: 'COMMENT', label: '评论' },
  { value: 'ANSWER', label: '问答回答' },
  { value: 'COURSE_REVIEW', label: '课程评价' },
  { value: 'COURSE_MATERIAL', label: '课程资料' },
  { value: 'USER', label: '用户' }
]

const TARGET_LABELS: Record<string, string> = {
  POST: '帖子',
  COMMENT: '评论',
  ANSWER: '回答',
  COURSE_REVIEW: '课程评价',
  COURSE_MATERIAL: '课程资料',
  USER: '用户'
}

const canHideActive = computed(() =>
  !!activeReport.value && activeReport.value.targetType !== 'USER'
)

function statusBadge(status: number) {
  if (status === 0) return { label: '待处理', cls: 'admin-pill--warn' }
  if (status === 1) return { label: '有效已处置', cls: 'admin-pill--ok' }
  return { label: '已驳回', cls: 'admin-pill--neutral' }
}

function targetLink(report: ReportInfo): string | null {
  if (report.targetType === 'POST') {
    return resolvePostDetailPath(report.targetId, report.targetKind)
  }
  if (report.targetType === 'USER') {
    return `/u/${report.targetId}`
  }
  return null
}

async function fetchCounts() {
  const [all, pending] = await Promise.all([getReportCount(), getPendingReportCount()])
  totalCount.value = all
  pendingCount.value = pending
}

async function fetchList() {
  loading.value = true
  try {
    const res = await getReportList({
      page: page.value,
      size: pageSize,
      status: statusTab.value === 'all' ? null : Number(statusTab.value),
      targetType: targetTypeFilter.value || null
    })
    reports.value = res.records || []
    total.value = res.total || 0
  } catch (e) {
    toast.error((e as Error).message || '加载举报列表失败')
    reports.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

watch([statusTab, targetTypeFilter], () => {
  page.value = 1
  fetchList()
})

function onPageChange(next: number) {
  page.value = next
  fetchList()
}

function openModal(report: ReportInfo) {
  activeReport.value = report
  handleStatus.value = '1'
  handleNote.value = ''
  hideTarget.value = report.targetType !== 'USER'
  enableMute.value = false
  muteDays.value = '3'
  handleOpen.value = true
}

async function submitHandle() {
  if (!activeReport.value || submitting.value) return
  const daysNum = enableMute.value ? Number(muteDays.value) : null
  if (handleStatus.value === '1' && enableMute.value && (!daysNum || daysNum < 1 || daysNum > 3650)) {
    toast.error('禁言天数须在 1 至 3650 之间')
    return
  }
  submitting.value = true
  try {
    const msg = await handleReport({
      reportId: String(activeReport.value.id),
      status: Number(handleStatus.value),
      handleNote: handleNote.value.trim(),
      hideTarget: handleStatus.value === '1' && canHideActive.value ? hideTarget.value : false,
      muteDays: handleStatus.value === '1' && enableMute.value ? daysNum : null
    })
    toast.success(msg || '举报已处理')
    handleOpen.value = false
    await Promise.all([fetchCounts(), fetchList(), refreshAdminBadges()])
  } catch (e) {
    toast.error((e as Error).message || '处理举报失败')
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
        <h1 class="admin-page__title">举报处理</h1>
        <p class="admin-page__sub hl-numeric">
          累计举报 {{ totalCount }} 条 · 当前待处理 {{ pendingCount }} 条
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
      <HlSegmented v-model="statusTab" :options="STATUS_TABS" aria-label="举报状态筛选" />
      <div class="admin-toolbar__group" style="width: 180px">
        <HlSelect v-model="targetTypeFilter" :options="TARGET_TYPE_OPTIONS" />
      </div>
    </div>

    <section class="admin-table-card">
      <div class="admin-table-card__head">
        <h2 class="admin-table-card__title">举报记录</h2>
        <span class="admin-table-card__meta hl-numeric">共 {{ total }} 条</span>
      </div>

      <HlSkeleton v-if="loading && !reports.length" height="180px" style="margin: 16px" />
      <HlState
        v-else-if="!reports.length"
        kind="empty"
        title="暂无匹配的举报记录"
        description="切换到其他状态或类型查看历史处理记录。"
      />
      <div v-else class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>目标内容</th>
              <th>举报人 / 被举报人</th>
              <th>理由与说明</th>
              <th>状态</th>
              <th>时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in reports" :key="String(item.id)">
              <td>
                <div class="report-target">
                  <span class="admin-pill admin-pill--neutral">{{ TARGET_LABELS[item.targetType] || item.targetType }}</span>
                  <span class="admin-cell-mono">#{{ item.targetId }}</span>
                </div>
                <div class="admin-cell-primary admin-cell-ellipsis" :title="item.targetPreview || ''">
                  {{ item.targetPreview || '—' }}
                </div>
              </td>
              <td>
                <div class="admin-cell-primary">{{ item.reporterNickname || item.reporterUsername }}</div>
                <span class="admin-cell-sub">被举报：{{ item.targetNickname || item.targetUsername || '—' }}</span>
              </td>
              <td>
                <div class="admin-cell-primary admin-cell-ellipsis" :title="item.reason">{{ item.reason }}</div>
                <span v-if="item.reasonDetail" class="admin-cell-sub admin-cell-ellipsis" :title="item.reasonDetail">
                  {{ item.reasonDetail }}
                </span>
              </td>
              <td>
                <span class="admin-pill" :class="statusBadge(item.status).cls">
                  {{ statusBadge(item.status).label }}
                </span>
                <span v-if="item.handlerNickname" class="admin-cell-sub">处理人：{{ item.handlerNickname }}</span>
              </td>
              <td class="admin-cell-mono">{{ formatAdminTime(item.createTime) }}</td>
              <td>
                <div class="admin-row-actions">
                  <HlButton
                    size="sm"
                    :variant="item.status === 0 ? 'primary' : 'secondary'"
                    @click="openModal(item)"
                  >
                    {{ item.status === 0 ? '处理' : '详情' }}
                  </HlButton>
                  <RouterLink
                    v-if="targetLink(item)"
                    :to="targetLink(item)!"
                    target="_blank"
                    class="admin-link"
                  >
                    查看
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
      :open="handleOpen"
      :title="activeReport?.status === 0 ? '处理举报' : '举报详情'"
      max-width="560px"
      :closable="!submitting"
      @close="handleOpen = false"
    >
      <template v-if="activeReport">
        <div class="admin-kv">
          <div class="admin-kv__row">
            <span class="admin-kv__label">目标</span>
            <span class="admin-kv__val">
              {{ TARGET_LABELS[activeReport.targetType] || activeReport.targetType }} #{{ activeReport.targetId }}
            </span>
          </div>
          <div v-if="activeReport.targetPreview" class="admin-kv__row">
            <span class="admin-kv__label">内容摘要</span>
            <span class="admin-kv__val">{{ activeReport.targetPreview }}</span>
          </div>
          <div class="admin-kv__row">
            <span class="admin-kv__label">举报人</span>
            <span class="admin-kv__val">{{ activeReport.reporterNickname }} ({{ activeReport.reporterUsername }})</span>
          </div>
          <div class="admin-kv__row">
            <span class="admin-kv__label">被举报人</span>
            <span class="admin-kv__val">{{ activeReport.targetNickname || '—' }}</span>
          </div>
          <div class="admin-kv__row">
            <span class="admin-kv__label">举报理由</span>
            <span class="admin-kv__val">{{ activeReport.reason }}</span>
          </div>
          <div v-if="activeReport.reasonDetail" class="admin-kv__row">
            <span class="admin-kv__label">补充说明</span>
            <span class="admin-kv__val">{{ activeReport.reasonDetail }}</span>
          </div>
          <div v-if="activeReport.status !== 0" class="admin-kv__row">
            <span class="admin-kv__label">处理结果</span>
            <span class="admin-kv__val">
              {{ statusBadge(activeReport.status).label }}
              <template v-if="activeReport.handleNote"> · {{ activeReport.handleNote }}</template>
            </span>
          </div>
        </div>

        <div v-if="activeReport.status === 0" class="admin-form">
          <HlField label="判定结论">
            <HlSegmented
              v-model="handleStatus"
              :options="[
                { value: '1', label: '有效举报（核实违规）' },
                { value: '2', label: '无效举报（驳回）' }
              ]"
            />
          </HlField>

          <div v-if="handleStatus === '1'" class="linkage-box">
            <div class="linkage-box__title">联动处置（可选，一次性闭环）</div>
            <HlCheckbox v-if="canHideActive" v-model="hideTarget">
              同时下架 / 隐藏被举报内容（自动记录审计日志）
            </HlCheckbox>
            <div class="linkage-mute">
              <HlCheckbox v-model="enableMute">同时禁言被举报用户</HlCheckbox>
              <div v-if="enableMute" class="linkage-mute__days">
                <HlInput v-model="muteDays" type="number" placeholder="天数" />
                <span>天</span>
              </div>
            </div>
          </div>

          <HlField label="处理备注" for-id="report-note">
            <HlTextarea
              id="report-note"
              v-model="handleNote"
              :rows="3"
              :maxlength="500"
              placeholder="请填写核查说明或处置依据..."
            />
          </HlField>
        </div>
      </template>

      <template #footer>
        <HlButton variant="secondary" :disabled="submitting" @click="handleOpen = false">
          {{ activeReport?.status === 0 ? '取消' : '关闭' }}
        </HlButton>
        <HlButton
          v-if="activeReport?.status === 0"
          :variant="handleStatus === '1' ? 'primary' : 'secondary'"
          :loading="submitting"
          @click="submitHandle"
        >
          确认提交
        </HlButton>
      </template>
    </HlSheet>
  </section>
</template>

<style scoped>
.report-target {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}

.linkage-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: var(--hl-radius-md);
  border: 1px solid var(--hl-stroke);
  background: var(--hl-surface-sunken);
}

.linkage-box__title {
  font-size: 12px;
  font-weight: 600;
  color: var(--hl-ink-2);
}

.linkage-mute {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.linkage-mute__days {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: 110px;
  font-size: var(--hl-text-sm);
  color: var(--hl-ink-2);
}
</style>
