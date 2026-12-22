<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HlAvatar, HlIcon, currentTheme, toggleTheme } from '@/design'
import { meshUser } from '@/mesh/session'
import { adminBadges } from '@/views/admin/adminState'

const props = defineProps<{
  mobileOpen?: boolean
}>()

const emit = defineEmits<{
  closeMobile: []
}>()

const route = useRoute()
const router = useRouter()

interface NavItem {
  icon: string
  label: string
  path: string
  badge?: () => number
}

const menuItems: NavItem[] = [
  { icon: 'layout', label: '总览', path: '/admin' },
  { icon: 'checkCircle', label: '审核队列', path: '/admin/moderation', badge: () => adminBadges.pendingModeration },
  { icon: 'flag', label: '举报处理', path: '/admin/reports', badge: () => adminBadges.pendingReports },
  { icon: 'mail', label: '申诉处理', path: '/admin/appeals', badge: () => adminBadges.pendingAppeals },
  { icon: 'document', label: '内容与公告', path: '/admin/content' },
  { icon: 'sparkles', label: '校园活动', path: '/admin/activities' },
  { icon: 'users', label: '用户管理', path: '/admin/users' },
  { icon: 'clock', label: '审计日志', path: '/admin/audits' }
]

const adminName = computed(() => meshUser.value?.nickname || '管理员')
const adminAvatar = computed(() => meshUser.value?.avatar)

function isActive(path: string): boolean {
  if (path === '/admin') {
    return route.path === '/admin' || route.path === '/admin/'
  }
  return route.path.startsWith(path)
}

function goTo(path: string) {
  router.push(path)
  emit('closeMobile')
}
</script>

<template>
  <div v-if="props.mobileOpen" class="admin-drawer-backdrop" @click="emit('closeMobile')" />
  <aside class="admin-sidebar" :class="{ 'is-open': props.mobileOpen }" aria-label="后台导航">
    <div class="admin-sidebar__brand">
      <RouterLink to="/home" class="hl-brand" @click="emit('closeMobile')">
        <span class="hl-brand__badge" aria-hidden="true">H</span>
        <span>HKUloop</span>
      </RouterLink>
      <span class="admin-sidebar__tag">后台</span>
      <button type="button" class="admin-sidebar__close" aria-label="关闭菜单" @click="emit('closeMobile')">
        <HlIcon name="close" :size="18" />
      </button>
    </div>

    <nav class="admin-sidebar__nav">
      <button
        v-for="item in menuItems"
        :key="item.path"
        type="button"
        class="admin-nav-item"
        :class="{ 'is-active': isActive(item.path) }"
        @click="goTo(item.path)"
      >
        <HlIcon :name="item.icon" :size="18" />
        <span class="admin-nav-item__label">{{ item.label }}</span>
        <span v-if="item.badge && item.badge() > 0" class="admin-nav-item__badge hl-numeric">
          {{ item.badge() > 99 ? '99+' : item.badge() }}
        </span>
      </button>
    </nav>

    <div class="admin-sidebar__footer">
      <div class="admin-sidebar__tools">
        <button
          type="button"
          class="admin-tool-btn"
          :aria-label="currentTheme === 'dark' ? '切换浅色模式' : '切换深色模式'"
          @click="toggleTheme()"
        >
          <HlIcon :name="currentTheme === 'dark' ? 'sun' : 'moon'" :size="16" />
          <span>{{ currentTheme === 'dark' ? '浅色模式' : '深色模式' }}</span>
        </button>
        <RouterLink to="/home" class="admin-tool-btn" @click="emit('closeMobile')">
          <HlIcon name="home" :size="16" />
          <span>返回社区</span>
        </RouterLink>
      </div>
      <div class="admin-sidebar__user">
        <HlAvatar :src="adminAvatar" :name="adminName" :size="36" />
        <div class="admin-sidebar__user-meta">
          <strong>{{ adminName }}</strong>
          <span>社区管理员</span>
        </div>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.admin-drawer-backdrop {
  display: none;
}

.admin-sidebar {
  width: 240px;
  height: 100dvh;
  position: fixed;
  top: 0;
  left: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  background: var(--hl-surface);
  border-right: 1px solid var(--hl-stroke);
}

.admin-sidebar__brand {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 56px;
  padding: 0 18px;
  border-bottom: 1px solid var(--hl-stroke);
}

.admin-sidebar__tag {
  padding: 2px 7px;
  border-radius: var(--hl-radius-sm);
  background: var(--hl-accent-soft);
  color: var(--hl-accent-text);
  font-size: 11px;
  font-weight: 600;
}

.admin-sidebar__close {
  display: none;
  margin-left: auto;
  width: 36px;
  height: 36px;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--hl-radius-md);
  background: transparent;
  color: var(--hl-ink-2);
  cursor: pointer;
}

.admin-sidebar__nav {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.admin-nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--hl-radius-md);
  background: transparent;
  color: var(--hl-ink-2);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
  transition: background-color var(--hl-dur-press), color var(--hl-dur-press);
}

.admin-nav-item:hover {
  background: var(--hl-surface-sunken);
  color: var(--hl-ink);
}

.admin-nav-item.is-active {
  background: var(--hl-accent-soft);
  color: var(--hl-accent-text);
  font-weight: 600;
}

.admin-nav-item__label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.admin-nav-item__badge {
  padding: 1px 7px;
  border-radius: var(--hl-radius-pill);
  background: var(--hl-danger-soft);
  color: var(--hl-danger-text);
  font-size: 11px;
  font-weight: 600;
}

.admin-sidebar__footer {
  padding: 12px;
  border-top: 1px solid var(--hl-stroke);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.admin-sidebar__tools {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.admin-tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 8px;
  border: 1px solid var(--hl-stroke);
  border-radius: var(--hl-radius-md);
  background: var(--hl-surface-sunken);
  color: var(--hl-ink-2);
  font-size: 12px;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;
}

.admin-tool-btn:hover {
  border-color: var(--hl-control-border);
  color: var(--hl-ink);
}

.admin-sidebar__user {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 4px 2px;
}

.admin-sidebar__user-meta {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.admin-sidebar__user-meta strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--hl-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.admin-sidebar__user-meta span {
  font-size: 12px;
  color: var(--hl-ink-3);
}

@media (max-width: 1023.98px) {
  .admin-drawer-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 39;
    background: var(--hl-backdrop);
  }

  .admin-sidebar {
    transform: translateX(-100%);
    transition: transform var(--hl-dur-state) var(--hl-ease-out);
  }

  .admin-sidebar.is-open {
    transform: translateX(0);
    box-shadow: var(--hl-shadow-float);
  }

  .admin-sidebar__close {
    display: inline-flex;
  }
}
</style>
