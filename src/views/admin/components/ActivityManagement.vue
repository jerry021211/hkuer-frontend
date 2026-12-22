<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { HlButton, HlIcon, HlSegmented, HlSelect, HlSkeleton, HlState } from '@/design'
import { loadSession } from '@/mesh/session'
import { useActivityAccount } from '@/mesh/useActivityAccount'
import { phaseLabel, registrationLabel } from '@/mesh/activity'
import { activityCategories, adminActivities, type Activity, type ActivityCategory, type ActivityPhase } from '@/mesh/activity-api'
import AdminPagination from './AdminPagination.vue'
import ActivityAdminSheet from './ActivityAdminSheet.vue'
import { hkTime, type ActivityPanel } from './activityAdmin'

const phases = [{ value: '', label: '全部' }, ...Object.entries(phaseLabel).map(([value, label]) => ({ value, label }))]
const categories = activityCategories.map(value => ({ value, label: value }))
const phase = ref<ActivityPhase | ''>('')
const category = ref<ActivityCategory | ''>('')
const pageSize = 12
const page = ref(1)
const rows = ref<Activity[]>([])
const total = ref(0)
const loading = ref(false)
const error = ref('')
const dialog = ref<{ id?: string, panel: ActivityPanel }>()
const account = useActivityAccount()
let sequence = 0

async function load(next = page.value) {
  const token = ++sequence
  page.value = next
  error.value = ''
  loading.value = true
  try {
    if (!account.value && !(await loadSession())) throw new Error('请重新登录管理员账号')
    if (sequence !== token) return
    const result = await adminActivities.list({ current: next, size: pageSize, phase: phase.value, category: category.value })
    if (sequence !== token) return
    if (!result.records.length && next > 1) return await load(1)
    rows.value = result.records
    total.value = result.total
  } catch (e) {
    if (sequence === token) error.value = (e as Error).message || '暂时无法加载活动'
  } finally {
    if (sequence === token) loading.value = false
  }
}

function show(panel: ActivityPanel, id?: string) {
  dialog.value = { id, panel }
}

function saved(created: boolean) {
  if (created && (phase.value || category.value)) {
    phase.value = ''
    category.value = ''
  } else {
    load(created ? 1 : page.value)
  }
}

watch([phase, category], () => load(1))
watch(account, (user, previous) => {
  ++sequence
  dialog.value = undefined
  rows.value = []
  total.value = 0
  if (user) load(1)
  else if (previous) {
    loading.value = false
    error.value = '请重新登录管理员账号'
  }
}, { immediate: true })
onBeforeUnmount(() => { ++sequence })
</script>

<template>
  <section class="admin-page">
    <header class="admin-page__head">
      <div>
        <h1 class="admin-page__title">校园活动</h1>
        <p class="admin-page__sub">管理免费活动、报名名单和操作记录。所有时间均为香港时间。</p>
      </div>
      <div class="admin-page__actions">
        <HlButton size="sm" :disabled="loading" @click="load()"><HlIcon name="refresh" :size="15" />刷新</HlButton>
        <HlButton size="sm" variant="primary" :disabled="!account" @click="show('edit')">
          <HlIcon name="plus" :size="16" />新建活动
        </HlButton>
      </div>
    </header>

    <div class="admin-toolbar">
      <HlSegmented v-model="phase" :options="phases" aria-label="筛选活动状态" />
      <HlSelect v-model="category" class="filter" aria-label="筛选活动类别" placeholder="全部类别" :options="categories" />
    </div>
    <section class="admin-table-card" :aria-busy="loading">
      <header class="admin-table-card__head">
        <h2 class="admin-table-card__title">活动列表</h2>
        <span v-if="!loading && !error" class="admin-table-card__meta hl-numeric">共 {{ total }} 场</span>
      </header>
      <HlSkeleton v-if="loading" height="168px" style="margin: 16px" />
      <HlState v-else-if="error" kind="error" :description="error" action-label="重新加载" @action="load()" />
      <HlState v-else-if="!rows.length" :title="phase || category ? '没有符合条件的活动' : '还没有校园活动'"
        :description="phase || category ? '试试其他状态或类别。' : '新建草稿，核对时间与报名条件后再发布。'" />
      <template v-else>
        <table class="admin-table activities">
          <thead><tr><th>活动 / 主办方</th><th>活动时间 / 地点</th><th>报名状态</th><th>人数 / 名额</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="item in rows" :key="item.id">
              <td class="identity">
                <div class="identity-content">
                  <div class="day hl-numeric"><span>{{ hkTime(item.startsAt).slice(5, 7) }} 月</span>{{ hkTime(item.startsAt).slice(8, 10) }}</div>
                  <div>
                    <button type="button" class="name" @click="show('detail', item.id)">{{ item.title }}</button>
                    <span class="admin-cell-sub">{{ item.category }} · {{ item.organizer }}</span>
                  </div>
                </div>
              </td>
              <td class="schedule">
                <span class="hl-numeric">{{ hkTime(item.startsAt) }}</span>
                <span class="admin-cell-sub">{{ item.location }}</span>
              </td>
              <td>
                <span class="admin-pill" :class="{
                  'admin-pill--ok': item.phase === 'OPEN', 'admin-pill--danger': item.phase === 'CANCELLED',
                  'admin-pill--warn': item.phase === 'FULL' || item.status === 'STOPPED',
                  'admin-pill--neutral': !['OPEN', 'CANCELLED', 'FULL'].includes(item.phase) && item.status !== 'STOPPED'
                }">{{ registrationLabel(item) }}</span>
                <span v-if="item.phase === 'UPCOMING'" class="admin-cell-sub">{{ hkTime(item.opensAt).slice(5) }} 开放</span>
                <span v-if="['OPEN', 'FULL'].includes(item.phase)" class="admin-cell-sub">{{ hkTime(item.closesAt).slice(5) }} 截止</span>
              </td>
              <td class="seats hl-numeric">
                <span v-if="item.status === 'CANCELLED'">原名单 {{ item.confirmedCount }} 人</span>
                <template v-else>
                  <strong>{{ item.confirmedCount }}</strong> / {{ item.capacity }}
                  <progress :value="item.confirmedCount" :max="item.capacity" aria-label="已报名比例" />
                </template>
              </td>
              <td class="commands">
                <div class="admin-row-actions">
                  <template v-if="item.status === 'DRAFT'">
                    <HlButton size="sm" @click="show('edit', item.id)">编辑</HlButton>
                    <HlButton size="sm" variant="primary" @click="show('publish', item.id)">预览发布</HlButton>
                  </template>
                  <template v-else>
                    <HlButton size="sm" @click="show('members', item.id)">报名名单</HlButton>
                    <HlButton size="sm" @click="show('detail', item.id)">管理</HlButton>
                  </template>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <AdminPagination :page="page" :page-size="pageSize" :total="total" @change="load" />
      </template>
    </section>
    <ActivityAdminSheet v-if="dialog" :id="dialog.id" :initial="dialog.panel" @close="dialog = undefined" @saved="saved" />
  </section>
</template>

<style scoped>
.filter { width: 124px; }
.activities { table-layout: fixed; }
.activities th:nth-child(1) { width: 29%; }
.activities th:nth-child(2) { width: 22%; }
.activities th:nth-child(4) { width: 13%; }
.activities th:nth-child(5) { width: 188px; }
.activities td { overflow-wrap: anywhere; }
.identity-content { display: flex; align-items: center; gap: 12px; }
.day {
  flex: 0 0 46px;
  padding: 5px 0;
  text-align: center;
  background: var(--hl-accent-soft);
  color: var(--hl-accent-text);
  border-radius: var(--hl-radius-md);
  font-size: 19px;
  line-height: 1.3;
  font-weight: 600;
}
.day span { display: block; font-size: 11px; }
.name {
  background: none;
  padding: 0;
  border: 0;
  text-align: left;
  font-size: var(--hl-text-md);
  font-weight: 600;
  color: var(--hl-ink);
  cursor: pointer;
  overflow-wrap: anywhere;
}
.name:hover { color: var(--hl-accent-text); }
.seats strong { color: var(--hl-ink); }
.seats progress { display: block; margin-top: 5px; width: 100%; height: 5px; accent-color: var(--hl-accent); }
@media (max-width: 1150px) {
  .activities, .activities tbody { display: block; }
  .activities thead { display: none; }
  .activities tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 16px; }
  .activities tr + tr { border-top: 1px solid var(--hl-stroke); }
  .activities td { display: block; border: none; padding: 0; }
  .identity, .schedule, .commands { grid-column: 1 / -1; }
  .schedule .admin-cell-sub { display: inline; margin-left: 8px; }
  .commands .admin-row-actions { display: flex; justify-content: flex-end; }
}
</style>
