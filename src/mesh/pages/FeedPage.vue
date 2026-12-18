<script setup lang="ts">
import { computed, onActivated, onDeactivated, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
    HlAvatar, HlButton, HlCard, HlChip, HlIcon, HlInfiniteList, HlInput, HlSelect,
    HlSkeleton, HlState, HlTextarea, LINE_MAP, navigateWithTransition, toast, useBreakpoint
} from '@/design'
import { contentApi, type MeshPost, type HomeInfo } from '../api'
import { courses, type Course } from '../course-api'
import { meshUser, requireSession } from '../session'
import MyStationPanel from '../components/MyStationPanel.vue'
import PostCard from '../components/PostCard.vue'
import PulseBoard from '../components/PulseBoard.vue'
import QuickPkTile from '../components/QuickPkTile.vue'

defineOptions({ name: 'FeedPage' })
const route = useRoute()
const router = useRouter()
const { isMobile } = useBreakpoint()
const kind = route.meta.kind === 'job' ? 'job' : route.meta.kind === 'life' ? 'life' : 'qa'
const routeTag = String(route.params.tag || '')
const isHome = kind === 'qa' && !routeTag && route.path !== '/search'
const title = routeTag ? '#' + routeTag : route.path === '/search' ? '搜索结果' : LINE_MAP[kind].label
const search = ref(String(route.query.q || ''))
const keyword = ref(search.value)
const tag = ref(routeTag)
const category = ref('')
const region = ref('')
const nextCursor = ref<string | null>(null)
const hasMore = ref(false)
const loading = ref(true)
const error = ref('')
const posts = ref<MeshPost[]>([])
const home = ref<HomeInfo>()
const deck = ref<Course[]>([])
const tickets = ref<MeshPost[]>([])
const pkLoading = ref(true)
const marketLoading = ref(true)
const pkError = ref('')
const marketError = ref('')
const draft = ref('')
const publishing = ref(false)
const expanded = ref(false)
const tags = ['内推', '选课', '秋招', '实习', 'AI', '美食', 'CDS', '校招', '这课咋样', '应届生', '毕业', '深圳', '实习毕业', '港大']
const categories = [
    ['', '全部'], ['求职经验', '经验分享'], ['找工作', '找工作'], ['内推', '内推机会'],
    ['招聘', '岗位信息'], ['简历', '简历互评'], ['行业资讯', '行业洞察']
] as const
const regions = ['', '港岛', '九龙', '新界', '深圳', '薄扶林', '中环', '铜锣湾', '旺角', '尖沙咀', '红磡', '观塘', '沙田', '大埔', '将军澳', '荃湾', '屯门', '元朗']
    .map(value => ({ value, label: value || '全部地区' }))
const lifeTags = ['新生', '校园', '美食', '探店', '王者', '搭子', '周末', '锐评', '从夯到拉', '港大牙医', '港大医学院', '港大计算机']
const filterTags = kind === 'life' ? lifeTags : routeTag ? [...new Set([routeTag, ...tags])] : tags
const done = computed(() => !hasMore.value)
let sequence = 0
let homeSequence = 0
let stageStarted = false
const active = ref(true)
let failedCursor: string | null = null
async function loadCourses() {
    pkLoading.value = true
    pkError.value = ''
    try {
        const { records } = await courses.list({ current: 1, size: 10 })
        const shuffled = [...records]
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1))
            const first = shuffled[i]!
            shuffled[i] = shuffled[j]!
            shuffled[j] = first
        }
        deck.value = shuffled
    } catch (e) { pkError.value = (e as Error).message }
    finally { pkLoading.value = false }
}
async function loadMarket() {
    marketLoading.value = true
    marketError.value = ''
    try {
        tickets.value = (await contentApi.list({ kind: 'market', current: 1, size: 3 })).records
    } catch (e) { marketError.value = (e as Error).message }
    finally { marketLoading.value = false }
}
async function loadHome() {
    const stamp = ++homeSequence
    try {
        const result = await contentApi.home()
        if (stamp === homeSequence) home.value = result
    } catch (e) { if (active.value && stamp === homeSequence) toast.error((e as Error).message) }
}
function requestPage(cursor: string | null) {
    const base = { kind, keyword: keyword.value, tag: tag.value, category: category.value, region: region.value, size: 20 }
    return contentApi.list(cursor ? { ...base, cursor } : { ...base, current: 1 })
}
async function fetchPage(cursor: string | null = null) {
    const stamp = ++sequence
    loading.value = true
    error.value = ''
    try {
        const result = await requestPage(cursor)
        if (stamp !== sequence) return
        const existing = cursor ? posts.value : []
        posts.value = [...new Map([...existing, ...result.records].map(p => [p.id, p])).values()]
        nextCursor.value = result.nextCursor ?? null
        hasMore.value = result.hasMore ?? (result.records.length >= 20 && posts.value.length < result.total)
    } catch (e) {
        if (stamp === sequence) {
            failedCursor = cursor
            error.value = (e as Error).message
        }
    } finally {
        if (stamp === sequence) {
            loading.value = false
            if (isHome && !stageStarted) {
                stageStarted = true
                void loadCourses()
                void loadMarket()
            }
        }
    }
}
function load() { return fetchPage(null) }
function refresh() { return fetchPage(null) }
function refreshHome() { void refresh(); void loadHome() }
function loadMore() { if (active.value && !loading.value && !done.value && nextCursor.value) void fetchPage(nextCursor.value) }
watch([tag, category, region, () => meshUser.value?.userId], () => {
    posts.value = []
    nextCursor.value = null
    hasMore.value = false
    if (active.value) void load()
}, { immediate: true })
onMounted(() => { if (isHome) void loadHome() })
onDeactivated(() => { active.value = false })
onActivated(() => {
    if (active.value) return
    active.value = true
    void refresh()
    if (isHome) void loadHome()
})
function detailPath(id: string) { return (kind === 'job' ? '/jobs/' : kind === 'life' ? '/life/' : '/question/') + id }
function open(id: string, el: HTMLElement) { return navigateWithTransition(router, detailPath(id), el) }
function openSlip(event: MouseEvent, id: string) {
    if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    void open(id, (event.currentTarget as HTMLElement).firstElementChild as HTMLElement)
}
function create() { if (requireSession()) router.push('/create/' + kind) }
function doSearch() {
    if (kind === 'qa') router.push({ path: '/search', query: { q: search.value } })
    else { keyword.value = search.value; void load() }
}
function focusDraft() {
    document.getElementById('quick-question')?.focus()
}
function collapse(event: MouseEvent) {
    if (expanded.value && !draft.value && !(event.target as Element).closest('.ask')) expanded.value = false
}
async function quickPublish() {
    if (!draft.value.trim() || !requireSession() || publishing.value) return
    publishing.value = true
    try {
        await contentApi.create({ kind: 'qa', title: draft.value, content: '', tags: [tag.value || '港大'], images: [] })
        draft.value = ''
        expanded.value = false
        toast.success('问题已发布')
        await load()
        await loadHome()
    } catch (e) { toast.error((e as Error).message) }
    finally { publishing.value = false }
}
</script>
<template>
    <section class="flow" :class="{ home: isHome }" :data-line="kind" @click.capture="collapse">
        <div class="stream">
            <template v-if="isHome">
                <RouterLink v-if="isMobile && home?.announcements[0]" to="/announcements" class="latest">
                    <HlIcon name="bell" :size="16" />
                    <span>{{ home.announcements[0].title }}</span>
                    <HlIcon name="chevronRight" :size="14" />
                </RouterLink>
                <HlCard class="ask" :class="{ expanded }" @click.self="focusDraft">
                    <form @submit.prevent="quickPublish" @click.self="focusDraft">
                        <HlTextarea id="quick-question" v-model="draft" :rows="expanded ? 3 : 1" :maxlength="200"
                            placeholder="有问题？问问港大同学…" @focus="expanded = true" />
                        <div v-if="expanded" class="ask-actions">
                            <HlButton size="sm" variant="ghost" @click="create"><HlIcon name="image" :size="16" />上传图片</HlButton>
                            <HlChip v-if="draft || tag">#{{ tag || '港大' }}</HlChip>
                            <HlButton size="sm" type="submit" variant="primary" :disabled="!draft.trim()" :loading="publishing">发布</HlButton>
                        </div>
                        <HlButton v-else size="sm" @click="focusDraft">发布</HlButton>
                    </form>
                </HlCard>
            </template>
            <header v-else class="board-head">
                <div><h1>{{ title }}</h1><p>{{ LINE_MAP[kind].tagline }}</p></div>
                <HlButton variant="primary" @click="create">{{ kind === 'job' ? '发布求职' : kind === 'life' ? '发布动态' : '发帖' }}</HlButton>
            </header>

            <div class="toolbar" aria-label="筛选帖子">
                <form v-if="!isHome" @submit.prevent="doSearch">
                    <HlInput v-model="search" type="search" :placeholder="kind === 'job' ? '公司、职位、标签' : '帖子、标签'" />
                    <HlButton type="submit" size="sm" icon-only aria-label="搜索"><HlIcon name="search" /></HlButton>
                </form>
                <template v-if="kind === 'job'">
                    <button v-for="[value, label] in categories" :key="value" class="filter" :aria-pressed="category === value" @click="category = value">
                        <HlChip :active="category === value" interactive>{{ label }}</HlChip>
                    </button>
                </template>
                <template v-else>
                    <HlSelect v-if="kind === 'life'" v-model="region" :options="regions" aria-label="地区" />
                    <button class="filter" :aria-pressed="!tag" @click="tag = ''"><HlChip :active="!tag" interactive>全部</HlChip></button>
                    <button v-for="t in filterTags" :key="t" class="filter" :aria-pressed="tag === t" @click="tag = tag === t ? '' : t">
                        <HlChip :active="tag === t" interactive>{{ t }}</HlChip>
                    </button>
                </template>
            </div>

            <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="fetchPage(failedCursor)" />
            <HlSkeleton v-if="loading && !posts.length" height="8rem" />
            <HlState v-else-if="!posts.length && !error" :title="kind === 'qa' ? '暂无问题' : '暂无内容'" description="试试其他标签，或发布第一条内容"
                :action-label="kind === 'qa' ? '发布提问' : '发布内容'" @action="create" />
            <div v-if="posts.length && kind === 'qa'" class="rows">
                <PostCard v-for="post in posts" :key="post.id" :post="post" @open="open" @changed="refresh" />
            </div>
            <div v-else-if="posts.length" :class="kind === 'life' ? 'photos' : 'rows'">
                <a v-for="post in posts" :key="post.id" :href="router.resolve(detailPath(post.id)).href" @click="openSlip($event, post.id)">
                    <article :class="kind === 'job' ? 'offer' : 'photo-card'">
                        <span v-if="kind === 'job'" class="monogram">{{ (post.company || post.title).slice(0, 1) }}</span>
                        <div v-else class="photo">
                            <img v-if="post.images?.[0]" :src="post.images[0]" :alt="post.title" loading="lazy" />
                            <HlIcon v-else name="image" :size="28" />
                        </div>
                        <div class="summary">
                            <h2>
                                <span v-if="kind === 'job' && (post.tags?.includes('内推') || post.category === '内推')" class="referral">内推</span>
                                {{ post.title }}
                            </h2>
                            <div v-if="kind === 'job'" class="metadata">{{ [post.company, post.role, post.region].filter(Boolean).join(' · ') || post.category }}</div>
                            <div v-else class="metadata">
                                {{ post.region || post.category || '生活' }}
                                <span v-if="post.rating != null" class="rating">★ {{ post.rating.toFixed(1) }}</span>
                            </div>
                            <div class="credit">
                                <HlAvatar :size="24" :src="post.authorAvatar" :name="post.authorName" />
                                <span>{{ post.authorName }}</span>
                                <HlIcon name="heart" :size="14" />{{ post.likeCount || 0 }}
                            </div>
                        </div>
                    </article>
                </a>
            </div>
            <HlInfiniteList v-if="posts.length && !error" :loading="loading" :done="done" @load="loadMore" />
        </div>

        <aside v-if="isHome" class="sidebar">
            <MyStationPanel v-if="!isMobile && active" />
            <PulseBoard :home="home" @refresh="refreshHome" />
            <HlState v-if="pkError" class="retry" kind="error" title="选课 PK" :description="pkError" action-label="重试" @action="loadCourses" />
            <QuickPkTile v-else :courses="deck" :loading="pkLoading" />
            <HlCard>
                <header><h2>二手速递</h2><RouterLink to="/marketplace">更多 →</RouterLink></header>
                <HlSkeleton v-if="marketLoading" height="40px" />
                <HlButton v-else-if="marketError" size="sm" @click="loadMarket">重试</HlButton>
                <div v-else-if="tickets.length" class="market">
                    <RouterLink v-for="item in tickets" :key="item.id" :to="'/marketplace/' + item.id">
                        <img v-if="item.images?.[0]" :src="item.images[0]" :alt="item.title" loading="lazy" />
                        <span v-else class="placeholder"><HlIcon name="image" /></span>
                        <span class="item-title">{{ item.title }}</span>
                        <strong class="hl-numeric">{{ item.price == null ? '面议' : 'HK$' + item.price.toLocaleString('en-HK') }}</strong>
                    </RouterLink>
                </div>
                <span v-else>暂无闲置</span>
            </HlCard>
            <HlCard>
                <header><h2>热门标签</h2></header>
                <div class="popular">
                    <RouterLink v-for="t in tags.slice(0, 8)" :key="t" :to="'/tag/' + encodeURIComponent(t)">#{{ t }}</RouterLink>
                </div>
            </HlCard>
            <footer>
                <RouterLink to="/announcements">公告</RouterLink> ·
                <RouterLink to="/about">关于</RouterLink> ·
                <RouterLink to="/app-guide">App 指南</RouterLink> · © HKUloop
            </footer>
        </aside>
    </section>
</template>

<style scoped>
.flow { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: 24px; text-align: left; }
.stream { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
.board-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; }
.board-head > div { min-width: 0; }
.board-head h1, .board-head p { margin: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.board-head h1 { font-size: 20px; font-weight: 600; }
.board-head p { color: var(--hl-ink-3); font-size: var(--hl-text-sm); }
.toolbar { display: flex; align-items: center; gap: 8px; overflow-x: auto; scrollbar-width: none; padding-block: 4px; }
.toolbar::-webkit-scrollbar { display: none; }
.toolbar > * { flex: none; }
.toolbar form { display: flex; align-items: center; gap: 6px; }
.toolbar .hl-input-wrap { width: 220px; min-height: 36px; padding: 0 10px; }
.toolbar .hl-select { width: auto; height: 36px; padding: 0 10px; font-size: var(--hl-text-sm); }
.toolbar :deep(.hl-input) { font-size: var(--hl-text-sm); }
.filter { display: flex; align-items: center; padding: 0; border: 0; background: none; cursor: pointer; }
@media (max-width: 639px) {
    .toolbar .hl-input-wrap { width: 158px; }
    .filter { min-height: 32px; }
}
.latest { display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px; background: var(--hl-surface); border: var(--hl-card-border); border-radius: var(--hl-radius-card); font-size: 13px; }
.latest span, .item-title, .credit span { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ask { padding: 10px 16px; }
.ask form, .ask-actions { display: flex; align-items: center; gap: 8px; }
.ask:not(.expanded) .hl-textarea { min-height: 0; height: 34px; padding: 5px 0; border: none !important; background: transparent !important; resize: none; overflow: hidden; }
.ask.expanded form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.ask.expanded { padding: 16px; }
.ask-actions > :last-child { margin-left: auto; }
.rows, .photo-card { overflow: hidden; background: var(--hl-surface); border: 1px solid var(--hl-stroke); border-radius: var(--hl-radius-card); }
.rows > a { display: block; }
.rows > :not(:last-child) { border-bottom: 1px solid var(--hl-stroke); }
.offer { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 14px; padding: 16px 20px; transition: background-color var(--hl-dur-press); }
.offer:hover { background: var(--hl-surface-sunken); }
.monogram, .photo, .placeholder { display: grid; place-items: center; background: var(--hl-surface-sunken); color: var(--hl-ink-2); }
.monogram { height: 40px; border-radius: var(--hl-radius-md); font-size: 18px; font-weight: 600; }
.summary h2 { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; font-size: 16px; font-weight: 600; line-height: 1.45; margin: 0; }
a:hover .summary h2 { color: var(--hl-accent-text); }
.referral { display: inline-block; padding: 1px 7px; font-size: 12px; font-weight: 500; border-radius: var(--hl-radius-pill); color: var(--hl-accent-text); background: var(--hl-accent-soft); vertical-align: middle; }
.metadata, .credit { display: flex; align-items: center; gap: 6px; margin-top: 6px; font-size: 13px; color: var(--hl-ink-2); overflow-wrap: anywhere; }
.credit { color: var(--hl-ink-3); }
.photos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.photo-card { height: 100%; }
.photo { aspect-ratio: 4 / 3; position: relative; }
.photo img { position: absolute; width: 100%; height: 100%; object-fit: cover; }
.photo-card .summary { padding: 12px; }
.photo-card h2 { min-height: 2.9em; }
.rating { margin-left: auto; color: var(--hl-sun-text); }
.sidebar { position: sticky; top: 72px; display: flex; flex-direction: column; gap: 16px; max-height: calc(100dvh - 88px); overflow-y: auto; scrollbar-width: none; font-size: 13px; }
.sidebar::-webkit-scrollbar { display: none; }
.sidebar > * { flex: none; }
.sidebar header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.sidebar h2 { margin: 0; font-size: 14px; font-weight: 600; }
.sidebar header a, .sidebar footer { color: var(--hl-ink-3); font-size: 12px; }
.sidebar a:hover { color: var(--hl-accent-text); }
.retry { padding: 16px; }
.market { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
.market a { display: flex; align-items: center; gap: 8px; }
.market img, .placeholder { width: 40px; height: 40px; object-fit: cover; border-radius: var(--hl-radius-sm); }
.market strong { font-weight: 500; }
.popular { display: flex; flex-wrap: wrap; gap: 6px 12px; color: var(--hl-ink-2); }
@media (min-width: 1024px) {
    .home { grid-template-columns: minmax(0, 1fr) 272px; }
}
@media (min-width: 1280px) {
    .home { grid-template-columns: minmax(0, 1fr) 300px; }
}
@media (max-width: 1023.98px) {
    .sidebar { display: none; }
    .photos { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .ask { padding: 6px 10px; }
    .offer { gap: 10px; padding: 12px; }
    .photo-card .summary { padding: 10px; }
    .photo-card h2 { font-size: 14px; }
}
</style>
