<script setup lang="ts">
import { ref, watch } from 'vue'
import { HlAvatar, HlBadge, HlButton, HlCard, HlIcon, HlSkeleton } from '@/design'
import { authDialog, meshUser } from '../session'
import { social, type Conversation, type Profile } from '../social-api'

const profile = ref<Profile>()
const recent = ref<Conversation[]>([])
const loading = ref(false)
const error = ref('')
watch(() => meshUser.value?.userId, (id, _, onCleanup) => {
    let current = true
    onCleanup(() => { current = false })
    profile.value = undefined
    recent.value = []
    error.value = ''
    if (!id) return
    loading.value = true
    social.profile(id).then(result => { if (current) profile.value = result }).catch(() => {})
    social.conversations().then(rows => {
        if (current) recent.value = rows.slice(0, 3)
    }).catch((e: Error) => { if (current) error.value = e.message })
        .finally(() => { if (current) loading.value = false })
}, { immediate: true })
</script>
<template>
    <HlCard class="station">
        <header>
            <h2>我的</h2>
            <RouterLink v-if="meshUser" to="/profile/info">主页 →</RouterLink>
        </header>
        <template v-if="meshUser">
            <RouterLink to="/profile/info" class="identity">
                <HlAvatar :size="40" :src="meshUser.avatar" :name="meshUser.nickname" />
                <strong>{{ meshUser.nickname }}</strong>
                <span v-if="profile?.verifiedHku" class="verified">HKU 认证</span>
            </RouterLink>
            <div class="stats hl-numeric">
                <RouterLink to="/profile/posts"><strong>{{ profile?.stats?.posts ?? '—' }}</strong>帖子</RouterLink>
                <span><strong>{{ profile?.stats?.likes ?? '—' }}</strong>获赞</span>
                <RouterLink to="/profile/bookmarks"><strong>{{ profile?.favorites?.length ?? '—' }}</strong>收藏</RouterLink>
            </div>
            <RouterLink v-if="meshUser.usertype === 1" to="/admin" class="admin-entry">
                <HlIcon name="shield" :size="15" />
                <span>进入管理后台</span>
                <HlIcon name="chevronRight" :size="14" class="admin-entry__arrow" />
            </RouterLink>
            <HlSkeleton v-if="loading" height="32px" />
            <p v-else-if="error" role="alert">{{ error }}</p>
            <div v-else-if="recent.length" class="recent">
                <h3>最近会话</h3>
                <RouterLink v-for="row in recent" :key="row.id" :to="'/chat/' + row.id" class="conversation">
                    <HlAvatar :size="24" :src="row.peerAvatar" :name="row.peerName" />
                    <strong>{{ row.peerName }}</strong>
                    <span>{{ row.lastMessage }}</span>
                    <HlBadge :count="row.unread" />
                </RouterLink>
            </div>
        </template>
        <template v-else>
            <p>登录后参与讨论、收藏帖子</p>
            <HlButton variant="primary" block @click="authDialog = 'login'">登录 / 注册</HlButton>
        </template>
    </HlCard>
</template>

<style scoped>
header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
h2 { margin: 0; font-size: 14px; font-weight: 600; }
header a { font-size: var(--hl-text-xs); color: var(--hl-ink-3); }
a:hover { color: var(--hl-accent-text); }
.station { font-size: var(--hl-text-sm); }
.identity, .conversation { display: flex; align-items: center; gap: 8px; }
.identity strong, .conversation strong, .conversation > span:nth-child(3) { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.identity strong { font-size: 15px; font-weight: 600; }
.verified { flex: none; border-radius: var(--hl-radius-pill); padding: 1px 7px; font-size: 12px; color: var(--hl-accent-text); background: var(--hl-accent-soft); }
.stats { display: grid; grid-template-columns: repeat(3, 1fr); margin-top: 12px; text-align: center; color: var(--hl-ink-3); font-size: 12px; }
.stats > * + * { border-left: 1px solid var(--hl-stroke); }
.stats strong { display: block; color: var(--hl-ink); font-size: 15px; font-weight: 600; }
.admin-entry { display: flex; align-items: center; gap: 6px; margin-top: 12px; padding: 8px 10px; border-radius: var(--hl-radius-md); background: var(--hl-accent-soft); color: var(--hl-accent-text); font-size: 13px; font-weight: 500; }
.admin-entry:hover { filter: brightness(0.97); color: var(--hl-accent-text); }
.admin-entry__arrow { margin-left: auto; }
.recent { margin-top: 12px; padding-top: 10px; border-top: var(--hl-card-border); }
h3 { margin: 0 0 4px; font-size: 13px; font-weight: 500; }
.conversation { padding: 4px 0; }
.conversation strong { max-width: 40%; font-weight: 500; }
.conversation > span:nth-child(3) { flex: 1; color: var(--hl-ink-3); }
p { color: var(--hl-ink-2); margin: 8px 0 12px; overflow-wrap: anywhere; }
</style>
