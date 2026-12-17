<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HlAvatar, HlButton, HlCard, HlChip, HlField, HlIcon, HlSelect, HlSkeleton, HlState, toast } from '@/design'
import { api } from '@/utils/request'
import { contentApi, plainText, dateText, type MeshPost } from '../api'
import { social } from '../social-api'
import { requireSession, meshUser } from '../session'
import ContentManagement from '../components/ContentManagement.vue'
import MatchMeter from '../components/MatchMeter.vue'
import ImageViewer from '../components/ImageViewer.vue'
import { rentalLabel, rentalPrice } from '../components/ListingCard.vue'

const route = useRoute(), router = useRouter()
const post = ref<MeshPost>(), matches = ref<MeshPost[]>([]), error = ref(''), matchError = ref('')
const busy = ref(false), matching = ref(false), zoom = ref(false)
const listing = computed(() => post.value?.rentalType === 'listing')
const statuses = [{ value: 'active', label: '进行中' }, { value: 'closed', label: '已结束' }]
let sequence = 0, matchSequence = 0
async function load() {
    const stamp = ++sequence
    error.value = ''
    try {
        const result = await contentApi.detail(String(route.params.id))
        if (result.kind !== 'rental') throw Error('房源或室友需求不存在')
        if (stamp === sequence) { post.value = result; void loadMatches() }
    } catch (e) { if (stamp === sequence) error.value = (e as Error).message }
}
async function loadMatches() {
    const id = post.value?.id
    if (!id) return
    const stamp = ++matchSequence
    matchError.value = ''
    matching.value = true
    try {
        const result = await api.get<MeshPost[]>('/java/mesh/public/rental/' + id + '/matches')
        if (stamp === matchSequence) matches.value = result
    } catch (e) { if (stamp === matchSequence) matchError.value = (e as Error).message }
    finally { if (stamp === matchSequence) matching.value = false }
}
watch(() => [route.params.id, meshUser.value?.userId], () => {
    ++matchSequence
    post.value = undefined
    matches.value = []
    zoom.value = false
    void load()
}, { immediate: true })
function rentalLink(p: MeshPost) { return (p.rentalType === 'listing' ? '/rental/' : '/roommates/') + p.id }
async function contact() {
    const p = post.value
    if (!p?.authorId || busy.value || !requireSession()) return
    busy.value = true
    try { await router.push('/chat/' + await social.start(p.authorId, p.id)) }
    catch (e) { toast.error((e as Error).message) }
    finally { busy.value = false }
}
async function status(value: string) {
    const p = post.value
    if (!p?.own || busy.value) return
    const previous = p.listingStatus
    p.listingStatus = value
    busy.value = true
    try { await api.post('/java/mesh/content/' + p.id + '/status', { status: value }); await load() }
    catch (e) { p.listingStatus = previous; toast.error((e as Error).message) }
    finally { busy.value = false }
}
async function favorite() {
    const p = post.value
    if (!p || busy.value || !requireSession()) return
    const previous = !!p.favorited, count = p.favoriteCount || 0
    p.favorited = !previous
    p.favoriteCount = Math.max(0, count + (previous ? -1 : 1))
    busy.value = true
    try { await contentApi.favorite(p.id, p.favorited) }
    catch (e) { p.favorited = previous; p.favoriteCount = count; toast.error((e as Error).message) }
    finally { busy.value = false }
}
</script>
<template>
    <section class="housing" data-line="rental">
        <RouterLink to="/rental" class="back">← 返回租房列表</RouterLink>
        <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="load" />
        <HlSkeleton v-else-if="!post" height="12rem" />
        <div v-else class="canvas">
            <div class="story">
                <HlCard line="rental" variant="tile" class="summary">
                    <ImageViewer v-if="listing && post.images?.length" v-model:open="zoom" gallery :images="post.images" :title="post.title" />
                    <header><HlChip line="rental" variant="minibus">{{ rentalLabel(post.rentalType) }}</HlChip>
                        <span v-if="post.status === 2 || post.listingStatus === 'closed'" class="sale">已下架</span></header>
                    <h1 class="hl-display">{{ post.title }}</h1>
                    <strong class="amount hl-numeric">{{ rentalPrice(post) }}</strong>
                    <div class="metadata">{{ [post.region, ...(post.roomTypes || []), post.leaseTerm, post.moveIn && '入住 ' + post.moveIn,
                            post.gender === 'female' ? '女生' : post.gender === 'male' ? '男生' : post.gender].filter(Boolean).join(' · ') }}</div>
                </HlCard>
                <HlCard class="description">
                    <h2>{{ listing ? '详细介绍' : post.rentalType === 'wanted' ? '需求描述' : '个人简介' }}</h2>
                    <p class="copy">{{ plainText(post.content) }}</p>
                    <div class="row"><HlChip v-for="habit in post.habits" :key="habit" line="rental" variant="soft">{{ habit }}</HlChip></div>
                    <small>{{ dateText(post.createdAt) }} · {{ post.viewCount || 0 }} 次浏览<span v-if="listing"> · {{ post.likeCount || 0 }} 喜欢</span></small>
                </HlCard>
            </div>
            <aside>
                <HlCard v-if="post.matchScore != null" line="rental"><h2>匹配度</h2><MatchMeter :score="post.matchScore" :reasons="post.matchReasons" /></HlCard>
                <HlCard line="rental" variant="tile" class="publisher">
                    <div class="row"><HlAvatar :src="post.authorAvatar" :name="post.authorName" :size="40" />
                        <RouterLink v-if="post.authorId" :to="'/u/' + post.authorId"><strong>{{ post.authorName }}</strong></RouterLink><strong v-else>{{ post.authorName }}</strong></div>
                    <HlButton v-if="!post.own" variant="primary" :disabled="busy || !post.authorId" @click="contact"><HlIcon name="chat" />联系发布者</HlButton>
                    <HlField v-else label="信息状态" for-id="listing-status"><HlSelect id="listing-status" :model-value="post.listingStatus || 'active'" :options="statuses" :disabled="busy" @update:model-value="status" /></HlField>
                    <HlButton variant="secondary" :aria-pressed="!!post.favorited" :disabled="busy"
                        @click="favorite"><HlIcon name="bookmark" />{{ post.favorited ? '取消收藏' : '收藏' }} {{ post.favoriteCount || 0 }}</HlButton>
                    <ContentManagement v-if="post.own" :id="post.id" :status="post.status" @changed="router.push('/rental')" />
                </HlCard>
                <HlCard class="safety"><strong><HlIcon name="shield" /> {{ listing ? '租房安全提示' : '找室友提示' }}</strong>
                    <p>{{ listing ? '社区仅提供信息展示，请通过站内私聊沟通，实地看房后签约，谨防诈骗。' : '先在站内沟通了解对方生活习惯，确定合适后再交换联系方式线下见面。注意保护个人隐私。' }}</p></HlCard>
            </aside>
            <section class="matches">
                <h2>{{ listing ? '匹配的室友' : '匹配的房源' }}</h2>
                <HlState v-if="matchError" kind="error" :description="matchError" action-label="重试" @action="loadMatches" />
                <HlSkeleton v-else-if="matching" height="5rem" />
                <p v-else-if="!matches.length">暂无匹配的{{ listing ? '室友' : '房源' }}</p>
                <RouterLink v-for="item in matches" :key="item.id" :to="rentalLink(item)">
                    <HlCard line="rental" interactive>
                        <HlChip line="rental" variant="minibus">{{ rentalLabel(item.rentalType) }}</HlChip>
                        <h3>{{ item.title }}</h3><small>{{ [item.region, rentalPrice(item)].filter(Boolean).join(' · ') }}</small>
                        <p>{{ plainText(item.content).slice(0, 120) }}</p><MatchMeter :score="item.matchScore" :reasons="item.matchReasons" />
                    </HlCard>
                </RouterLink>
            </section>
        </div>
    </section>
</template>
<style scoped>
.housing, .canvas, .story, aside, .publisher, .summary, .description, .matches { display: grid; min-width: 0; align-content: start; gap: var(--hl-space-4); }
.housing { max-width: 1044px; margin-inline: auto; text-align: left; overflow-wrap: anywhere; }
.back, .publisher a { display: inline-flex; align-items: center; min-height: 44px; width: fit-content; font-weight: 500; }
.summary header, .row { display: flex; align-items: center; flex-wrap: wrap; gap: var(--hl-space-2); }
.row:empty { display: none; }
.row .hl-chip { white-space: normal; }
.housing h1, .housing h2, .copy { margin: 0; }
.housing h1 { font-size: 24px; line-height: 1.4; font-weight: 600; }
.housing h2 { font-size: var(--hl-text-xl); }
.housing h3 { margin: var(--hl-space-2) 0; font-size: var(--hl-text-lg); }
.amount { font-size: 20px; font-weight: 600; }
.metadata { font-size: 14px; color: var(--hl-ink-2); }
.hl-btn[aria-pressed="true"] { background: var(--hl-accent-soft); color: var(--hl-accent-text); }
.sale { padding: 3px 9px; background: var(--hl-surface-sunken); color: var(--hl-ink-2); border-radius: var(--hl-radius-pill); font-size: 13px; }
.copy { font-size: 16px; line-height: 1.75; white-space: pre-wrap; }
.housing small, .safety p { color: var(--hl-ink-2); font-size: var(--hl-text-sm); }
.housing h2, .housing h3, .housing strong { font-weight: 600; }
.safety p { margin: var(--hl-space-2) 0 0; }
@media (min-width: 1024px) {
    .canvas { grid-template-columns: minmax(0, 1fr) 300px; }
    aside { grid-row: 1 / span 2; grid-column: 2; align-self: start; position: sticky; top: calc(var(--hl-dock-height) + var(--hl-space-4)); }
    .matches { grid-column: 1; }
}
</style>
