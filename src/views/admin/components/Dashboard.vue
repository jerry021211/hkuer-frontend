<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { HlButton, HlCard, HlIcon, HlSegmented, HlSkeleton, HlState, toast } from '@/design'
import {
  formatAdminTime,
  getAdminOverview,
  getCommentCount,
  getOnlineCount,
  getPostCount,
  getUserCount,
  type AdminOverview
} from '@/api/console'
import { adminBadges } from '../adminState'

const router = useRouter()

const loading = ref(true)
const error = ref('')
const days = ref<'7' | '30'>('7')

const totalUsers = ref(0)
const totalPosts = ref(0)
const totalComments = ref(0)
const onlineUsers = ref(0)
const overview = ref<AdminOverview | null>(null)

const KIND_LABELS: Record<string, { label: string; color: string }> = {
  qa: { label: '问答', color: 'var(--hl-qa-fill)' },
  job: { label: '求职', color: 'var(--hl-job-fill)' },
  life: { label: '生活', color: 'var(--hl-life-fill)' },
  market: { label: '二手', color: 'var(--hl-market-fill)' },
  rental: { label: '租房', color: 'var(--hl-rental-fill)' },
  course: { label: '课程', color: 'var(--hl-course-fill)' }
}

const TARGET_TYPE_LABELS: Record<string, string> = {
  post: '帖子',
  answer: '回答',
  review: '课程评价',
  material: '课程资料',
  group: '学习小组',
  course: '课程',
  announcement: '公告',
  comment: '评论',
  report: '举报',
  appeal: '申诉',
  user: '用户'
}

const statsCards = computed(() => [
  { label: '注册用户', value: totalUsers.value, hint: `禁言 ${overview.value?.mutedUsers ?? 0} · 封禁 ${overview.value?.bannedUsers ?? 0}` },
  { label: '累计帖子', value: totalPosts.value, hint: `近 ${days.value} 天新增 ${periodPosts.value}` },
  { label: '累计评论', value: totalComments.value, hint: '含根评论与回复' },
  { label: '当前在线', value: onlineUsers.value, hint: '实时活跃会话' }
])

const todoItems = computed(() => [
  {
    key: 'moderation',
    label: '待审核 / 拦截帖子',
    count: overview.value?.pendingModeration ?? 0,
    path: '/admin/moderation'
  },
  {
    key: 'reports',
    label: '待处理举报',
    count: overview.value?.pendingReports ?? 0,
    path: '/admin/reports'
  },
  {
    key: 'appeals',
    label: '待处理申诉',
    count: overview.value?.pendingAppeals ?? 0,
    path: '/admin/appeals'
  }
])

const trends = computed(() => overview.value?.trends ?? [])
const periodPosts = computed(() => trends.value.reduce((sum, item) => sum + item.posts, 0))
const periodUsers = computed(() => trends.value.reduce((sum, item) => sum + item.users, 0))
const maxTrendValue = computed(() => {
  let max = 1
  for (const t of trends.value) {
    if (t.posts > max) max = t.posts
    if (t.users > max) max = t.users
  }
  return max
})

const distribution = computed(() => overview.value?.distribution ?? [])
const totalDistributed = computed(() => distribution.value.reduce((sum, d) => sum + d.count, 0))

function shortDate(iso: string) {
  return iso.slice(5)
}

function shouldShowLabel(index: number) {
  if (days.value === '7') return true
  return index === 0 || index === trends.value.length - 1 || index % 5 === 0
}

async function loadAll() {
  loading.value = true
  error.value = ''
  try {
    const [u, p, c, o, ov] = await Promise.all([
      getUserCount(),
      getPostCount(),
      getCommentCount(),
      getOnlineCount(),
      getAdminOverview(days.value === '30' ? 30 : 7)
    ])
    totalUsers.value = u
    totalPosts.value = p
    totalComments.value = c
    onlineUsers.value = o
    overview.value = ov
    adminBadges.pendingModeration = ov.pendingModeration
    adminBadges.pendingReports = ov.pendingReports
    adminBadges.pendingAppeals = ov.pendingAppeals
  } catch (e) {
    error.value = (e as Error).message || '加载总览数据失败'
    toast.error(error.value)
  } finally {
    loading.value = false
  }
}

async function onWindowChange(val: string) {
  days.value = val === '30' ? '30' : '7'
  try {
    overview.value = await getAdminOverview(days.value === '30' ? 30 : 7)
  } catch (e) {
    toast.error((e as Error).message || '切换周期失败')
  }
}

onMounted(loadAll)
</script>

<template>
  <section class="admin-page">
    <header class="admin-page__head">
      <div>
        <h1 class="admin-page__title">治理总览</h1>
        <p class="admin-page__sub">实时查看社区规模、待办治理任务与近期操作审计</p>
      </div>
      <div class="admin-page__actions">
        <HlButton variant="secondary" size="sm" :disabled="loading" @click="loadAll">
          <HlIcon name="refresh" :size="15" />
          刷新数据
        </HlButton>
      </div>
    </header>

    <HlState v-if="error && !overview" kind="error" :description="error" action-label="重试" @action="loadAll" />

    <template v-else>
      <section class="todo-strip" aria-label="待办治理任务">
        <button
          v-for="todo in todoItems"
          :key="todo.key"
          type="button"
          class="todo-tile"
          :class="{ 'has-pending': todo.count > 0 }"
          @click="router.push(todo.path)"
        >
          <span class="todo-tile__label">{{ todo.label }}</span>
          <strong class="todo-tile__count hl-numeric">{{ loading ? '—' : todo.count }}</strong>
          <span class="todo-tile__go">
            去处理
            <HlIcon name="chevronRight" :size="14" />
          </span>
        </button>
      </section>

      <section class="kpi-grid" aria-label="核心规模指标">
        <HlCard v-for="card in statsCards" :key="card.label" class="kpi-card">
          <span class="kpi-card__label">{{ card.label }}</span>
          <strong class="kpi-card__value hl-numeric">{{ loading ? '—' : card.value.toLocaleString() }}</strong>
          <span class="kpi-card__hint">{{ card.hint }}</span>
        </HlCard>
      </section>

      <section class="charts-grid">
        <HlCard class="chart-card">
          <div class="chart-card__head">
            <div>
              <h2>新增趋势</h2>
              <p class="chart-card__sub hl-numeric">
                近 {{ days }} 天发帖 {{ periodPosts }} · 新用户 {{ periodUsers }}
              </p>
            </div>
            <HlSegmented
              :model-value="days"
              :options="[
                { value: '7', label: '近 7 天' },
                { value: '30', label: '近 30 天' }
              ]"
              aria-label="趋势时间窗口"
              @update:model-value="onWindowChange"
            />
          </div>

          <HlSkeleton v-if="loading && !trends.length" height="190px" />
          <div v-else class="trend-chart">
            <div class="trend-legend">
              <span><i class="dot dot--posts" /> 新增帖子</span>
              <span><i class="dot dot--users" /> 新增用户</span>
            </div>
            <div class="trend-bars" :class="{ 'is-dense': days === '30' }">
              <div
                v-for="(item, idx) in trends"
                :key="item.date"
                class="trend-col"
                :title="`${item.date}：发帖 ${item.posts}，新用户 ${item.users}`"
              >
                <div class="trend-col__tracks">
                  <span
                    class="trend-bar trend-bar--posts"
                    :style="{ height: `${Math.max(item.posts > 0 ? 6 : 2, (item.posts / maxTrendValue) * 100)}%` }"
                  />
                  <span
                    class="trend-bar trend-bar--users"
                    :style="{ height: `${Math.max(item.users > 0 ? 6 : 2, (item.users / maxTrendValue) * 100)}%` }"
                  />
                </div>
                <span class="trend-col__label hl-numeric">{{ shouldShowLabel(idx) ? shortDate(item.date) : '' }}</span>
              </div>
            </div>
          </div>
        </HlCard>

        <HlCard class="chart-card">
          <div class="chart-card__head">
            <div>
              <h2>公开内容分布</h2>
              <p class="chart-card__sub hl-numeric">合计 {{ totalDistributed.toLocaleString() }} 条已公开内容</p>
            </div>
          </div>
          <HlSkeleton v-if="loading && !distribution.length" height="190px" />
          <div v-else class="dist-list">
            <div v-for="row in distribution" :key="row.kind" class="dist-row">
              <div class="dist-row__meta">
                <span class="dist-row__name">
                  <i class="dot" :style="{ background: KIND_LABELS[row.kind]?.color || 'var(--hl-accent)' }" />
                  {{ KIND_LABELS[row.kind]?.label || row.kind }}
                </span>
                <span class="dist-row__val hl-numeric">
                  {{ row.count }}
                  <em>{{ totalDistributed ? Math.round((row.count / totalDistributed) * 100) : 0 }}%</em>
                </span>
              </div>
              <div class="dist-bar">
                <div
                  class="dist-bar__fill"
                  :style="{
                    width: `${totalDistributed ? Math.max(row.count > 0 ? 3 : 0, (row.count / totalDistributed) * 100) : 0}%`,
                    background: KIND_LABELS[row.kind]?.color || 'var(--hl-accent)'
                  }"
                />
              </div>
            </div>
          </div>
        </HlCard>
      </section>

      <section class="admin-table-card">
        <div class="admin-table-card__head">
          <h2 class="admin-table-card__title">最近治理审计</h2>
          <RouterLink to="/admin/audits" class="admin-link">
            查看全部日志
            <HlIcon name="chevronRight" :size="14" />
          </RouterLink>
        </div>

        <HlSkeleton v-if="loading && !overview" height="140px" style="margin: 16px" />
        <HlState
          v-else-if="!overview?.recentAudits?.length"
          kind="empty"
          title="暂无治理审计记录"
          description="管理员审核帖子、下架内容、处理举报或申诉后，记录会自动显示在这里。"
        />
        <div v-else class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>时间</th>
                <th>操作人</th>
                <th>目标</th>
                <th>状态变更</th>
                <th>处理理由</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="log in overview.recentAudits" :key="log.id">
                <td class="admin-cell-mono">{{ formatAdminTime(log.createdAt) }}</td>
                <td class="admin-cell-primary">{{ log.actorNickname || log.actorId }}</td>
                <td>
                  <span class="admin-pill admin-pill--neutral">
                    {{ TARGET_TYPE_LABELS[log.targetType] || log.targetType }}
                  </span>
                  <span class="admin-cell-mono" style="margin-left: 6px">#{{ log.targetId }}</span>
                </td>
                <td class="admin-cell-mono">{{ log.previousStatus }} → {{ log.newStatus }}</td>
                <td class="admin-cell-ellipsis" :title="log.reason">{{ log.reason }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.todo-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.todo-tile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 16px 18px;
  border-radius: var(--hl-radius-card);
  border: 1px solid var(--hl-stroke);
  background: var(--hl-surface);
  cursor: pointer;
  text-align: left;
  transition: border-color var(--hl-dur-press), background-color var(--hl-dur-press);
}

.todo-tile:hover {
  border-color: var(--hl-accent);
}

.todo-tile.has-pending {
  border-color: color-mix(in srgb, var(--hl-sun) 45%, var(--hl-stroke));
  background: color-mix(in srgb, var(--hl-sun-soft) 35%, var(--hl-surface));
}

.todo-tile__label {
  font-size: var(--hl-text-sm);
  color: var(--hl-ink-2);
  font-weight: 500;
}

.todo-tile__count {
  font-size: 28px;
  line-height: 1.1;
  font-weight: 700;
  color: var(--hl-ink);
}

.todo-tile.has-pending .todo-tile__count {
  color: var(--hl-sun-text);
}

.todo-tile__go {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: var(--hl-accent-text);
  font-weight: 500;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.kpi-card__label {
  font-size: var(--hl-text-sm);
  color: var(--hl-ink-3);
}

.kpi-card__value {
  font-size: 26px;
  font-weight: 700;
  color: var(--hl-ink);
  line-height: 1.15;
}

.kpi-card__hint {
  font-size: 12px;
  color: var(--hl-ink-3);
}

.charts-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 14px;
}

.chart-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.chart-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.chart-card__head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--hl-ink);
}

.chart-card__sub {
  margin: 3px 0 0;
  font-size: 12px;
  color: var(--hl-ink-3);
}

.trend-legend {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 12px;
  color: var(--hl-ink-2);
  margin-bottom: 12px;
}

.trend-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 2px;
}

.dot--posts {
  background: var(--hl-accent);
}

.dot--users {
  background: var(--hl-course-fill);
}

.trend-bars {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 8px;
  height: 170px;
  align-items: end;
}

.trend-bars.is-dense {
  gap: 3px;
}

.trend-col {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.trend-col__tracks {
  flex: 1;
  width: 100%;
  max-width: 28px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 3px;
}

.trend-bar {
  flex: 1;
  border-radius: 3px 3px 0 0;
  transition: height var(--hl-dur-state) var(--hl-ease-out);
}

.trend-bar--posts {
  background: var(--hl-accent);
}

.trend-bar--users {
  background: color-mix(in srgb, var(--hl-course-fill) 78%, transparent);
}

.trend-col__label {
  height: 16px;
  font-size: 11px;
  color: var(--hl-ink-3);
  white-space: nowrap;
}

.dist-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dist-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.dist-row__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--hl-text-sm);
}

.dist-row__name {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--hl-ink);
  font-weight: 500;
}

.dist-row__val {
  color: var(--hl-ink-2);
}

.dist-row__val em {
  margin-left: 6px;
  font-style: normal;
  color: var(--hl-ink-3);
  font-size: 12px;
}

.dist-bar {
  height: 7px;
  border-radius: var(--hl-radius-pill);
  background: var(--hl-surface-sunken);
  overflow: hidden;
}

.dist-bar__fill {
  height: 100%;
  border-radius: var(--hl-radius-pill);
  transition: width var(--hl-dur-state) var(--hl-ease-out);
}

@media (max-width: 1100px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .charts-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 639.98px) {
  .todo-strip,
  .kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>
