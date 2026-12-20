<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  HlButton,
  HlConfirm,
  HlField,
  HlIcon,
  HlInput,
  HlSegmented,
  HlSheet,
  HlSkeleton,
  HlState,
  toast
} from '@/design'
import {
  banUser,
  formatAdminTime,
  getAllUserList,
  muteUser,
  unbanUser,
  unmuteUser,
  updateUserType,
  type UserInfo
} from '@/api/console'
import { meshUser } from '@/mesh/session'
import AdminPagination from './AdminPagination.vue'

type FilterTab = 'all' | 'muted' | 'banned' | 'admins'
type ActionKind = 'mute' | 'ban' | 'unmute' | 'unban' | 'grantAdmin' | 'revokeAdmin'

const tab = ref<FilterTab>('all')
const searchEmail = ref('')
const searchNickname = ref('')
const page = ref(1)
const pageSize = 12
const total = ref(0)
const users = ref<UserInfo[]>([])
const loading = ref(false)

const daysSheetOpen = ref(false)
const confirmOpen = ref(false)
const actionKind = ref<ActionKind>('mute')
const targetUser = ref<UserInfo | null>(null)
const actionDays = ref('3')
const submitting = ref(false)

const TABS = [
  { value: 'all', label: '全部用户' },
  { value: 'muted', label: '禁言中' },
  { value: 'banned', label: '封禁中' },
  { value: 'admins', label: '管理员' }
]

const currentAdminId = computed(() => meshUser.value?.userId || '')

function statusMeta(status: number) {
  if (status === 1) return { label: '禁言中', cls: 'admin-pill--warn' }
  if (status === 2) return { label: '已封禁', cls: 'admin-pill--danger' }
  return { label: '正常', cls: 'admin-pill--ok' }
}

const confirmCopy = computed(() => {
  const name = targetUser.value?.nickname || targetUser.value?.username || ''
  switch (actionKind.value) {
    case 'unmute':
      return { title: '解除禁言', message: `确定解除用户「${name}」的禁言状态吗？`, danger: false }
    case 'unban':
      return { title: '解除封禁', message: `确定解除用户「${name}」的封禁状态吗？`, danger: false }
    case 'grantAdmin':
      return { title: '设为管理员', message: `确定授予用户「${name}」社区管理员权限吗？`, danger: false }
    case 'revokeAdmin':
      return { title: '取消管理员', message: `确定取消用户「${name}」的社区管理员权限吗？`, danger: true }
    default:
      return { title: '确认操作', message: '', danger: false }
  }
})

async function fetchUsers() {
  loading.value = true
  try {
    const res = await getAllUserList({
      page: page.value,
      size: pageSize,
      email: searchEmail.value.trim() || undefined,
      nickname: searchNickname.value.trim() || undefined,
      status: tab.value === 'muted' ? 1 : tab.value === 'banned' ? 2 : null,
      usertype: tab.value === 'admins' ? 1 : null
    })
    users.value = res.records || []
    total.value = res.total || 0
  } catch (e) {
    toast.error((e as Error).message || '加载用户列表失败')
    users.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

watch(tab, () => {
  page.value = 1
  fetchUsers()
})

function onSearch() {
  page.value = 1
  fetchUsers()
}

function onReset() {
  searchEmail.value = ''
  searchNickname.value = ''
  tab.value = 'all'
  page.value = 1
  fetchUsers()
}

function onPageChange(next: number) {
  page.value = next
  fetchUsers()
}

function triggerAction(kind: ActionKind, user: UserInfo) {
  targetUser.value = user
  actionKind.value = kind
  if (kind === 'mute' || kind === 'ban') {
    actionDays.value = kind === 'mute' ? '3' : '7'
    daysSheetOpen.value = true
  } else {
    confirmOpen.value = true
  }
}

async function executeAction() {
  if (!targetUser.value || submitting.value) return
  const userId = targetUser.value.userId
  const daysNum = Number(actionDays.value)
  if ((actionKind.value === 'mute' || actionKind.value === 'ban') && (!daysNum || daysNum < 1 || daysNum > 3650)) {
    toast.error('天数须在 1 至 3650 之间')
    return
  }
  submitting.value = true
  try {
    let msg = ''
    switch (actionKind.value) {
      case 'mute':
        msg = await muteUser(userId, daysNum)
        break
      case 'ban':
        msg = await banUser(userId, daysNum)
        break
      case 'unmute':
        msg = await unmuteUser(userId)
        break
      case 'unban':
        msg = await unbanUser(userId)
        break
      case 'grantAdmin':
        msg = await updateUserType(userId, 1)
        break
      case 'revokeAdmin':
        msg = await updateUserType(userId, 0)
        break
    }
    toast.success(msg || '操作已完成')
    daysSheetOpen.value = false
    confirmOpen.value = false
    await fetchUsers()
  } catch (e) {
    toast.error((e as Error).message || '操作失败')
  } finally {
    submitting.value = false
  }
}

onMounted(fetchUsers)
</script>

<template>
  <section class="admin-page">
    <header class="admin-page__head">
      <div>
        <h1 class="admin-page__title">用户管理</h1>
        <p class="admin-page__sub">统一检索社区用户，管理禁言、封号状态与管理员角色</p>
      </div>
      <div class="admin-page__actions">
        <HlButton variant="secondary" size="sm" :disabled="loading" @click="fetchUsers">
          <HlIcon name="refresh" :size="15" />
          刷新
        </HlButton>
      </div>
    </header>

    <div class="admin-toolbar">
      <HlSegmented v-model="tab" :options="TABS" aria-label="用户状态筛选" />
      <div class="admin-toolbar__group">
        <div style="width: 190px">
          <HlInput v-model="searchNickname" placeholder="搜索昵称" @keydown.enter="onSearch" />
        </div>
        <div style="width: 210px">
          <HlInput v-model="searchEmail" placeholder="搜索邮箱" @keydown.enter="onSearch" />
        </div>
        <HlButton size="sm" variant="primary" @click="onSearch">搜索</HlButton>
        <HlButton size="sm" variant="secondary" @click="onReset">重置</HlButton>
      </div>
    </div>

    <section class="admin-table-card">
      <div class="admin-table-card__head">
        <h2 class="admin-table-card__title">用户列表</h2>
        <span class="admin-table-card__meta hl-numeric">共 {{ total }} 位</span>
      </div>

      <HlSkeleton v-if="loading && !users.length" height="180px" style="margin: 16px" />
      <HlState
        v-else-if="!users.length"
        kind="empty"
        title="未找到匹配的用户"
        description="尝试清空搜索条件或切换筛选分组。"
      />
      <div v-else class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>用户</th>
              <th>邮箱</th>
              <th>角色</th>
              <th>状态与截止时间</th>
              <th>注册时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in users" :key="user.userId">
              <td>
                <div class="admin-cell-primary">{{ user.nickname || user.username }}</div>
                <span class="admin-cell-sub admin-cell-mono">@{{ user.username }}</span>
              </td>
              <td class="admin-cell-ellipsis" :title="user.email || ''">{{ user.email || '—' }}</td>
              <td>
                <span class="admin-pill" :class="user.usertype === 1 ? 'admin-pill--ok' : 'admin-pill--neutral'">
                  {{ user.usertype === 1 ? '管理员' : '普通用户' }}
                </span>
              </td>
              <td>
                <span class="admin-pill" :class="statusMeta(user.status).cls">
                  {{ statusMeta(user.status).label }}
                </span>
                <span v-if="user.status === 1 && user.muteEndTime" class="admin-cell-sub admin-cell-mono">
                  至 {{ formatAdminTime(user.muteEndTime) }}
                </span>
                <span v-else-if="user.status === 2 && user.banEndTime" class="admin-cell-sub admin-cell-mono">
                  至 {{ formatAdminTime(user.banEndTime) }}
                </span>
              </td>
              <td class="admin-cell-mono">{{ formatAdminTime(user.createdAt) }}</td>
              <td>
                <div class="admin-row-actions">
                  <template v-if="user.usertype !== 1">
                    <HlButton v-if="user.status === 0" size="sm" variant="secondary" @click="triggerAction('mute', user)">
                      禁言
                    </HlButton>
                    <HlButton v-if="user.status === 1" size="sm" variant="primary" @click="triggerAction('unmute', user)">
                      解禁
                    </HlButton>
                    <HlButton v-if="user.status !== 2" size="sm" variant="danger" @click="triggerAction('ban', user)">
                      封号
                    </HlButton>
                    <HlButton v-if="user.status === 2" size="sm" variant="primary" @click="triggerAction('unban', user)">
                      解封
                    </HlButton>
                    <HlButton size="sm" variant="ghost" @click="triggerAction('grantAdmin', user)">
                      设管理员
                    </HlButton>
                  </template>
                  <template v-else>
                    <HlButton
                      size="sm"
                      variant="secondary"
                      :disabled="user.userId === currentAdminId"
                      :title="user.userId === currentAdminId ? '不能取消自己的管理员权限' : ''"
                      @click="triggerAction('revokeAdmin', user)"
                    >
                      {{ user.userId === currentAdminId ? '当前账号' : '取消管理员' }}
                    </HlButton>
                  </template>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <AdminPagination :page="page" :page-size="pageSize" :total="total" :loading="loading" @change="onPageChange" />
    </section>

    <HlSheet
      :open="daysSheetOpen"
      :title="actionKind === 'mute' ? '禁言用户' : '封禁用户'"
      max-width="440px"
      :closable="!submitting"
      @close="daysSheetOpen = false"
    >
      <div v-if="targetUser" class="admin-kv">
        <div class="admin-kv__row">
          <span class="admin-kv__label">目标用户</span>
          <span class="admin-kv__val">{{ targetUser.nickname }} ({{ targetUser.email || targetUser.username }})</span>
        </div>
      </div>
      <div class="admin-form">
        <HlField :label="(actionKind === 'mute' ? '禁言' : '封禁') + '时长（天）'" for-id="punish-days" required>
          <HlInput id="punish-days" v-model="actionDays" type="number" placeholder="请输入 1–3650" />
        </HlField>
        <div class="quick-days">
          <HlButton
            v-for="d in ['1', '3', '7', '30', '365']"
            :key="d"
            size="sm"
            :variant="actionDays === d ? 'primary' : 'secondary'"
            @click="actionDays = d"
          >
            {{ d }} 天
          </HlButton>
        </div>
      </div>
      <template #footer>
        <HlButton variant="secondary" :disabled="submitting" @click="daysSheetOpen = false">取消</HlButton>
        <HlButton variant="danger" :loading="submitting" @click="executeAction">
          确认{{ actionKind === 'mute' ? '禁言' : '封号' }}
        </HlButton>
      </template>
    </HlSheet>

    <HlConfirm
      :open="confirmOpen"
      :title="confirmCopy.title"
      :message="confirmCopy.message"
      :danger="confirmCopy.danger"
      :loading="submitting"
      @cancel="confirmOpen = false"
      @confirm="executeAction"
    />
  </section>
</template>

<style scoped>
.quick-days {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
