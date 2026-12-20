<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import {
  HlButton,
  HlChip,
  HlField,
  HlIcon,
  HlInput,
  HlSegmented,
  HlSheet,
  HlSkeleton,
  HlState,
  HlTextarea,
  toast
} from '@/design'
import {
  formatAdminTime,
  getModerationQueue,
  resolvePostDetailPath,
  type ModerationQueueItem
} from '@/api/console'
import { moderationApi, type ModerationStatus } from '@/mesh/moderation'
import AdminPagination from './AdminPagination.vue'
import { refreshAdminBadges } from '../adminState'

const stateFilter = ref('all')
const keyword = ref('')
const page = ref(1)
const pageSize = 15
const total = ref(0)
const rows = ref<ModerationQueueItem[]>([])
const loading = ref(false)

const drawerOpen = ref(false)
const detailLoading = ref(false)
const activeDetail = ref<ModerationStatus | null>(null)
const decisionReason = ref('')
const busy = ref(false)

const STATE_OPTIONS = [
  { value: 'all', label: '全部异常' },
  { value: 'attention', label: '待人工介入' },
  { value: 'local_blocked', label: '本地词拦截' },
  { value: 'ad_review', label: '广告待核' },
  { value: 'rejected', label: '审核未通过' },
  { value: 'processing', label: '审核中' }
]

const KIND_TEXT: Record<string, string> = {
  qa: '问答',
  job: '求职',
  life: '生活',
  market: '二手',
  rental: '租房'
}

function statusMeta(reviewStatus: string): { label: string; cls: string } {
  switch (reviewStatus) {
    case 'NEEDS_ATTENTION': return { label: '待人工处理', cls: 'admin-pill--danger' }
    case 'LOCAL_BLOCKED': return { label: '本地词拦截', cls: 'admin-pill--warn' }
    case 'AD_REVIEW': return { label: '广告待核', cls: 'admin-pill--warn' }
    case 'REJECTED': return { label: '未通过', cls: 'admin-pill--danger' }
    case 'QUEUED':
    case 'PROCESSING':
    case 'RETRY_WAIT': return { label: '机器审核中', cls: 'admin-pill--neutral' }
    default: return { label: reviewStatus, cls: 'admin-pill--neutral' }
  }
}

async function load() {
  loading.value = true
  try {
    const res = await getModerationQueue({
      state: stateFilter.value,
      keyword: keyword.value.trim() || undefined,
      current: page.value,
      size: pageSize
    })
    rows.value = res.records || []
    total.value = res.total || 0
  } catch (e) {
    toast.error((e as Error).message || '加载审核队列失败')
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

watch(stateFilter, () => {
  page.value = 1
  load()
})

function onSearch() {
  page.value = 1
  load()
}

function onReset() {
  keyword.value = ''
  stateFilter.value = 'all'
  page.value = 1
  load()
}

function onPageChange(next: number) {
  page.value = next
  load()
}

async function openReview(item: ModerationQueueItem) {
  drawerOpen.value = true
  detailLoading.value = true
  activeDetail.value = null
  decisionReason.value = ''
  try {
    activeDetail.value = await moderationApi.status(item.postId)
  } catch (e) {
    toast.error((e as Error).message || '加载审核详情失败')
    drawerOpen.value = false
  } finally {
    detailLoading.value = false
  }
}

async function submitDecision(approve: boolean) {
  if (!activeDetail.value || busy.value) return
  if (!decisionReason.value.trim()) {
    toast.error('请填写审核处理理由')
    return
  }
  busy.value = true
  try {
    await moderationApi.decide(
      activeDetail.value.postId,
      activeDetail.value.version,
      approve,
      decisionReason.value.trim()
    )
    toast.success(approve ? '已提交人工放行决定' : '已标记不予通过')
    drawerOpen.value = false
    await Promise.all([load(), refreshAdminBadges()])
  } catch (e) {
    toast.error((e as Error).message || '处理失败')
  } finally {
    busy.value = false
  }
}

async function triggerRetry() {
  if (!activeDetail.value || busy.value) return
  busy.value = true
  try {
    await moderationApi.retry(activeDetail.value.postId, activeDetail.value.version)
    toast.success('已重新安排机器审核')
    drawerOpen.value = false
    await Promise.all([load(), refreshAdminBadges()])
  } catch (e) {
    toast.error((e as Error).message || '安排重试失败')
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="admin-page">
    <header class="admin-page__head">
      <div>
        <h1 class="admin-page__title">内容审核队列</h1>
        <p class="admin-page__sub">集中处理机器审核异常、本地词拦截、广告待复核及被拒内容</p>
      </div>
      <div class="admin-page__actions">
        <HlButton variant="secondary" size="sm" :disabled="loading" @click="load">
          <HlIcon name="refresh" :size="15" />
          刷新
        </HlButton>
      </div>
    </header>

    <div class="admin-toolbar">
      <HlSegmented v-model="stateFilter" :options="STATE_OPTIONS" aria-label="审核状态筛选" />
      <div class="admin-toolbar__group">
        <div style="width: 240px">
          <HlInput
            v-model="keyword"
            placeholder="搜索标题 / 帖子ID / 作者昵称"
            @keydown.enter="onSearch"
          />
        </div>
        <HlButton size="sm" variant="primary" @click="onSearch">搜索</HlButton>
        <HlButton size="sm" variant="secondary" @click="onReset">重置</HlButton>
      </div>
    </div>

    <section class="admin-table-card">
      <div class="admin-table-card__head">
        <h2 class="admin-table-card__title">待审与异常帖子</h2>
        <span class="admin-table-card__meta hl-numeric">共 {{ total }} 条</span>
      </div>

      <HlSkeleton v-if="loading && !rows.length" height="180px" style="margin: 16px" />
      <HlState
        v-else-if="!rows.length"
        kind="empty"
        title="当前筛选下暂无待审帖子"
        description="所有帖子均已正常通过或已处理完毕。"
      />
      <div v-else class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>帖子</th>
              <th>版块</th>
              <th>作者</th>
              <th>审核状态</th>
              <th>拦截 / 异常原因</th>
              <th>更新时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in rows" :key="item.postId">
              <td>
                <div class="admin-cell-primary admin-cell-ellipsis" :title="item.title">{{ item.title }}</div>
                <span class="admin-cell-sub admin-cell-mono">#{{ item.postId }} · v{{ item.contentVersion }}</span>
              </td>
              <td>
                <span class="admin-pill admin-pill--neutral">{{ KIND_TEXT[item.kind || ''] || '社区' }}</span>
              </td>
              <td>{{ item.authorNickname || item.authorId }}</td>
              <td>
                <span class="admin-pill" :class="statusMeta(item.reviewStatus).cls">
                  {{ statusMeta(item.reviewStatus).label }}
                </span>
              </td>
              <td>
                <div class="admin-cell-ellipsis" :title="item.reason || item.lastError || ''">
                  {{ item.reason || item.lastError || '—' }}
                </div>
              </td>
              <td class="admin-cell-mono">{{ formatAdminTime(item.updatedAt || item.createdAt) }}</td>
              <td>
                <div class="admin-row-actions">
                  <HlButton size="sm" variant="primary" @click="openReview(item)">审阅处理</HlButton>
                  <RouterLink
                    :to="resolvePostDetailPath(item.postId, item.kind)"
                    target="_blank"
                    class="admin-link"
                  >
                    预览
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

    <HlSheet :open="drawerOpen" title="人工审核详情" max-width="640px" :closable="!busy" @close="drawerOpen = false">
      <HlSkeleton v-if="detailLoading" height="200px" />
      <template v-else-if="activeDetail">
        <div class="admin-kv">
          <div class="admin-kv__row">
            <span class="admin-kv__label">标题</span>
            <span class="admin-kv__val">{{ activeDetail.title }}</span>
          </div>
          <div class="admin-kv__row">
            <span class="admin-kv__label">帖子 ID</span>
            <span class="admin-kv__val admin-cell-mono">#{{ activeDetail.postId }} · 第 {{ activeDetail.version }} 版</span>
          </div>
          <div class="admin-kv__row">
            <span class="admin-kv__label">当前状态</span>
            <span class="admin-kv__val">
              <span class="admin-pill" :class="statusMeta(activeDetail.reviewStatus).cls">
                {{ statusMeta(activeDetail.reviewStatus).label }}
              </span>
            </span>
          </div>
          <div v-if="activeDetail.reason" class="admin-kv__row">
            <span class="admin-kv__label">系统说明</span>
            <span class="admin-kv__val">{{ activeDetail.reason }}</span>
          </div>
          <div v-if="activeDetail.lastError" class="admin-kv__row">
            <span class="admin-kv__label">技术异常</span>
            <span class="admin-kv__val" style="color: var(--hl-danger-text)">{{ activeDetail.lastError }}</span>
          </div>
          <div v-if="activeDetail.matchedAdWords?.length" class="admin-kv__row">
            <span class="admin-kv__label">命中关键词</span>
            <span class="admin-kv__val review-keywords">
              <HlChip v-for="word in activeDetail.matchedAdWords" :key="word" variant="sun">{{ word }}</HlChip>
            </span>
          </div>
        </div>

        <div v-if="activeDetail.textSnapshot !== undefined" class="review-snapshot">
          <div class="review-snapshot__label">本次待审文本快照</div>
          <pre>{{ activeDetail.textSnapshot }}</pre>
        </div>

        <div v-if="activeDetail.canDecide" class="admin-form" style="margin-top: 16px">
          <HlField label="审核处理理由（写入审计记录并通知作者）" for-id="mod-reason" required>
            <HlTextarea
              id="mod-reason"
              v-model="decisionReason"
              :rows="3"
              :maxlength="500"
              placeholder="请填写通过或驳回的具体依据..."
            />
          </HlField>
        </div>
        <p v-else class="review-hint">
          当前状态暂不可直接人工裁决，可点击下方链接跳转审核状态页查看最新进展或安排重试。
        </p>
      </template>

      <template #footer>
        <RouterLink
          v-if="activeDetail"
          :to="'/moderation/' + activeDetail.postId"
          target="_blank"
          class="admin-link"
          style="margin-right: auto"
        >
          打开独立审核页
          <HlIcon name="externalLink" :size="13" />
        </RouterLink>
        <HlButton variant="secondary" :disabled="busy" @click="drawerOpen = false">关闭</HlButton>
        <HlButton v-if="activeDetail?.canRetry" variant="secondary" :loading="busy" @click="triggerRetry">
          重跑机器审核
        </HlButton>
        <HlButton
          v-if="activeDetail?.canDecide"
          variant="danger"
          :loading="busy"
          :disabled="!decisionReason.trim()"
          @click="submitDecision(false)"
        >
          不予通过
        </HlButton>
        <HlButton
          v-if="activeDetail?.canDecide"
          variant="primary"
          :loading="busy"
          :disabled="!decisionReason.trim() || ['QUEUED', 'PROCESSING', 'RETRY_WAIT'].includes(activeDetail.reviewStatus)"
          @click="submitDecision(true)"
        >
          {{ activeDetail.reviewStatus === 'LOCAL_BLOCKED' ? '解除本地拦截并送云审' : '审核通过' }}
        </HlButton>
      </template>
    </HlSheet>
  </section>
</template>

<style scoped>
.review-keywords {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.review-snapshot__label {
  font-size: 12px;
  font-weight: 600;
  color: var(--hl-ink-3);
  margin-bottom: 6px;
}

.review-snapshot pre {
  margin: 0;
  padding: 12px 14px;
  max-height: 220px;
  overflow: auto;
  border-radius: var(--hl-radius-md);
  border: 1px solid var(--hl-stroke);
  background: var(--hl-surface-sunken);
  color: var(--hl-ink);
  font-family: var(--hl-font-mono);
  font-size: 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.review-hint {
  margin: 14px 0 0;
  font-size: var(--hl-text-sm);
  color: var(--hl-ink-3);
}
</style>
