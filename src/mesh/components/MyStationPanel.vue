<script setup lang="ts">
import { ref, watch } from 'vue'
import { CREATABLE_LINES, HlAvatar, HlBadge, HlButton, HlCard, HlChip, HlIcon, HlSkeleton } from '@/design'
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
    <aside class="station">
        <HlCard variant="tile">
            <h2 class="hl-display">My Station</h2>
            <template v-if="meshUser">
                <div class="passport">
                    <RouterLink to="/profile/info" class="identity">
                        <HlAvatar :src="meshUser.avatar" :name="meshUser.nickname" :verified="profile?.verifiedHku" />
                        <span><small class="hl-mono">HKUer Passport</small><strong>{{ meshUser.nickname }}</strong></span>
                        <HlChip v-if="profile?.verifiedHku" line="qa" variant="soft">HKU 认证</HlChip>
                    </RouterLink>
                    <RouterLink to="/profile/posts" class="stats">我的帖子 <b class="hl-mono">{{ profile?.stats?.posts ?? '→' }}</b></RouterLink>
                </div>
                <h3>最近会话</h3>
                <HlSkeleton v-if="loading" height="3rem" />
                <p v-else-if="error" role="alert">{{ error }}</p>
                <p v-else-if="!recent.length">暂无会话</p>
                <RouterLink v-for="row in recent" :key="row.id" :to="'/chat/' + row.id" class="conversation">
                    <HlAvatar :size="32" :src="row.peerAvatar" :name="row.peerName" />
                    <span><strong>{{ row.peerName }}</strong><small>{{ row.lastMessage }}</small></span>
                    <HlBadge :count="row.unread" />
                </RouterLink>
                <nav aria-label="快速发布">
                    <RouterLink v-for="line in CREATABLE_LINES" :key="line.key" :to="'/create/' + line.createKind">
                        <HlChip :line="line.key" active interactive><HlIcon :name="line.icon" :size="14" />发{{ line.label }}</HlChip>
                    </RouterLink>
                </nav>
            </template>
            <template v-else>
                <div class="guest"><HlIcon name="tram" :size="32" /><strong>登上 HKUmesh 叮叮车</strong></div>
                <HlButton variant="primary" block @click="authDialog = 'login'">登录</HlButton>
            </template>
        </HlCard>
    </aside>
</template>
<style scoped>
.station { align-self: start; position: sticky; top: calc(var(--hl-dock-height) + var(--hl-space-5)); min-width: 0; }
.station h2 { font-size: var(--hl-text-xl); margin: 0 0 var(--hl-space-4); }
.station h3 { font-size: var(--hl-text-sm); margin: var(--hl-space-4) 0 var(--hl-space-1); }
.passport, .guest { background: linear-gradient(125deg, var(--hl-qa-soft), var(--hl-surface), var(--hl-course-soft)); padding: var(--hl-space-3); border: var(--hl-card-border); border-radius: var(--hl-radius-md); }
.identity, .conversation, .guest, .stats { display: flex; align-items: center; gap: var(--hl-space-2); }
.identity { flex-wrap: wrap; overflow-wrap: anywhere; }
.identity span > strong, .conversation small { display: block; }
.stats { margin-top: var(--hl-space-2); justify-content: space-between; }
.station small, .station p, .stats { font-size: var(--hl-text-sm); color: var(--hl-ink-2); }
.conversation { padding-block: var(--hl-space-2); border-bottom: var(--hl-card-border); }
.conversation > span:nth-child(2) { min-width: 0; flex: 1; }
.conversation small, .conversation strong { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.station nav { display: flex; flex-wrap: wrap; gap: var(--hl-space-2); margin-top: var(--hl-space-4); }
.guest { color: var(--hl-qa-text); margin-bottom: var(--hl-space-4); }
</style>
