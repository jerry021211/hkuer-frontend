<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { HlIcon, HlToastHost, currentTheme, toggleTheme } from '@/design'
import { loadSession } from '@/mesh/session'
import AdminSidebar from '@/components/AdminSidebar/index.vue'
import { refreshAdminBadges } from './adminState'
import './admin.css'

const mobileOpen = ref(false)

onMounted(async () => {
  try {
    await loadSession()
  } catch {}
  await refreshAdminBadges()
})
</script>

<template>
  <div class="hl-app admin-shell">
    <AdminSidebar :mobile-open="mobileOpen" @close-mobile="mobileOpen = false" />

    <div class="admin-body">
      <header class="admin-mobile-bar">
        <button type="button" class="admin-icon-btn" aria-label="打开菜单" @click="mobileOpen = true">
          <HlIcon name="menu" :size="20" />
        </button>
        <RouterLink to="/admin" class="hl-brand">
          <span class="hl-brand__badge" aria-hidden="true">H</span>
          HKUloop 后台
        </RouterLink>
        <div class="admin-mobile-bar__actions">
          <button
            type="button"
            class="admin-icon-btn"
            :aria-label="currentTheme === 'dark' ? '切换浅色模式' : '切换深色模式'"
            @click="toggleTheme()"
          >
            <HlIcon :name="currentTheme === 'dark' ? 'sun' : 'moon'" :size="18" />
          </button>
          <RouterLink to="/home" class="admin-icon-btn" aria-label="返回社区">
            <HlIcon name="home" :size="18" />
          </RouterLink>
        </div>
      </header>

      <main class="admin-main">
        <router-view />
      </main>
    </div>

    <HlToastHost />
  </div>
</template>

<style scoped>
.admin-shell {
  min-height: 100dvh;
  background: var(--hl-canvas);
  color: var(--hl-ink);
}

.admin-body {
  margin-left: 240px;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}

.admin-mobile-bar {
  display: none;
}

.admin-main {
  flex: 1;
  width: 100%;
  max-width: 1240px;
  margin: 0 auto;
  padding: 24px 28px 48px;
}

.admin-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: var(--hl-radius-md);
  background: transparent;
  color: var(--hl-ink-2);
  cursor: pointer;
  text-decoration: none;
}

.admin-icon-btn:hover {
  background: var(--hl-surface-sunken);
  color: var(--hl-ink);
}

@media (max-width: 1023.98px) {
  .admin-body {
    margin-left: 0;
  }

  .admin-mobile-bar {
    position: sticky;
    top: 0;
    z-index: 30;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 52px;
    padding: 0 10px;
    background: var(--hl-surface);
    border-bottom: 1px solid var(--hl-stroke);
  }

  .admin-mobile-bar__actions {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .admin-main {
    padding: 16px 14px 36px;
  }
}
</style>
