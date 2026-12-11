<script setup lang="ts">
import { computed, onActivated, onDeactivated, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
    deterministicTilt, HlAvatar, HlButton, HlCard, HlChip, HlIcon, HlInfiniteList, HlInput,
    HlSkeleton, HlState, HlTextarea, HlTicket, LINE_MAP, navigateWithTransition, toast, useBreakpoint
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
const { isWideDesktop } = useBreakpoint()
// The shell caches a separate feed instance for each route path.
const kind = route.meta.kind === 'job' ? 'job' : route.meta.kind === 'life' ? 'life' : 'qa'
const routeTag = String(route.params.tag || '')
const isHome = kind === 'qa' && !routeTag && route.path !== '/search'
const title = routeTag ? '# ' + routeTag : LINE_MAP[kind].label + '广场'
const search = ref(String(route.query.q || ''))
const keyword = ref(search.value)
const tag = ref(routeTag)
const category = ref('')
const region = ref('')
const page = ref(1)
const total = ref(0)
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
const tags = ['内推', 'CDS', '校招', '这课咋样', '选课', '秋招', '实习', 'AI', '美食', '应届生', '毕业', '深圳', '实习毕业', '港大']
const categories = [
    ['', '全部'], ['求职经验', '经验分享'], ['找工作', '找工作'], ['内推', '内推机会'],
    ['招聘', '岗位信息'], ['简历', '简历互评'], ['行业资讯', '行业洞察']
] as const
const regions = ['', '港岛', '九龙', '新界', '深圳', '薄扶林', '中环', '铜锣湾', '旺角', '尖沙咀', '红磡', '观塘', '沙田', '大埔', '将军澳', '荃湾', '屯门', '元朗']
const lifeTags = ['新生', '校园', '美食', '探店', '王者', '搭子', '周末', '锐评', '从夯到拉', '港大牙医', '港大医学院', '港大计算机']
const done = computed(() => page.value * 20 >= total.value)
let sequence = 0
let homeSequence = 0
let stageStarted = false
const active = ref(true)
let failedPage = 1
let failedRefresh = false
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
function requestPage(current: number) {
    return contentApi.list({ kind, keyword: keyword.value, tag: tag.value, category: category.value, region: region.value, current, size: 20 })
}
async function fetchPage(nextPage: number, refreshAll = false) {
    const stamp = ++sequence
    loading.value = true
    error.value = ''
    try {
        const results = refreshAll
            ? await Promise.all(Array.from({ length: nextPage }, (_, i) => requestPage(i + 1)))
            : [await requestPage(nextPage)]
        if (stamp !== sequence) return
        const existing = refreshAll || nextPage === 1 ? [] : posts.value
        posts.value = [...new Map([...existing, ...results.flatMap(r => r.records)].map(p => [p.id, p])).values()]
        total.value = results[0]!.total
        page.value = Math.min(nextPage, Math.max(1, Math.ceil(total.value / 20)))
    } catch (e) {
        if (stamp === sequence) {
            failedPage = nextPage
            failedRefresh = refreshAll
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
function load() { return fetchPage(1) }
function refresh() { return fetchPage(page.value, true) }
function refreshHome() { void refresh(); void loadHome() }
function loadMore() { if (active.value && !loading.value && !done.value) void fetchPage(page.value + 1) }
watch([tag, category, region, () => meshUser.value?.userId], () => {
    posts.value = []
    page.value = 1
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
async function quickPublish() {
    if (!requireSession() || publishing.value) return
    publishing.value = true
    try {
        await contentApi.create({ kind: 'qa', title: draft.value, content: '', tags: [tag.value || '港大'], images: [] })
        draft.value = ''
        toast.success('叮！问题已发布')
        await load()
        await loadHome()
    } catch (e) { toast.error((e as Error).message) }
    finally { publishing.value = false }
}
</script>
<template>
    <section class="square" :data-line="kind">
        <div v-if="isHome" class="bento">
            <PulseBoard class="pulse-slot" :home="home" @refresh="refreshHome" />
            <HlState v-if="pkError" class="pk-slot" kind="error" title="选课 PK" :description="pkError" action-label="重试" @action="loadCourses" />
            <QuickPkTile v-else class="pk-slot" :courses="deck" :loading="pkLoading" />
            <HlCard class="mini-tile" line="qa" variant="tile" filled>
                <h2>热门贴纸</h2>
                <div class="wall">
                    <RouterLink v-for="t in ['选课', '内推', '秋招', '美食']" :key="t" :to="'/tag/' + encodeURIComponent(t)">
                        <HlChip line="qa" :tilt-seed="t" interactive>#{{ t }}</HlChip>
                    </RouterLink>
                </div>
            </HlCard>
            <HlCard class="mini-tile" line="market" variant="tile" filled>
                <h2><RouterLink to="/marketplace">集市速递 →</RouterLink></h2>
                <HlSkeleton v-if="marketLoading" height="3rem" />
                <HlButton v-else-if="marketError" size="sm" @click="loadMarket">重试</HlButton>
                <div v-else-if="tickets.length" class="tickets">
                    <RouterLink v-for="item in tickets" :key="item.id" :to="'/marketplace/' + item.id">
                        <HlTicket interactive><strong>{{ item.title }}</strong><span class="hl-mono">{{ item.price == null ? '面议' : 'HK$' + item.price }}</span></HlTicket>
                    </RouterLink>
                </div>
                <p v-else>暂无闲置</p>
            </HlCard>
        </div>
        <HlCard v-else :line="kind" variant="tile" filled class="line-hero">
            <div><h1 class="hl-display">{{ title }}</h1><p>{{ LINE_MAP[kind].tagline }}</p></div>
            <HlButton variant="primary" @click="create">＋ 发帖</HlButton>
            <form @submit.prevent="doSearch">
                <HlInput v-model="search" type="search" :placeholder="kind === 'job' ? '搜索公司、职位、标签…' : '搜索帖子、标签…'">
                    <template #prefix><HlIcon name="search" /></template>
                </HlInput>
                <HlButton type="submit">搜索</HlButton>
            </form>
        </HlCard>
        <div class="flow" :class="{ home: isHome }">
            <div class="stream">
                <HlCard v-if="isHome" line="qa" class="ask">
                    <form @submit.prevent="quickPublish">
                        <label for="quick-question"><HlIcon name="chat" /> 快速提问</label>
                        <HlTextarea id="quick-question" v-model="draft" :rows="1" :maxlength="200" placeholder="分享你的想法、提问或求助…" @focus="requireSession" />
                        <div class="ask-actions">
                            <HlButton size="sm" icon-only variant="ghost" aria-label="上传图片提问" @click="create"><HlIcon name="image" /></HlButton>
                            <span v-if="draft"># {{ tag || '港大' }}</span>
                            <HlButton size="sm" type="submit" variant="primary" :disabled="!draft.trim()" :loading="publishing">发布</HlButton>
                        </div>
                    </form>
                </HlCard>
                <div v-if="kind === 'job'" class="filters" aria-label="求职分类">
                    <button v-for="[value, label] in categories" :key="value" :aria-pressed="category === value" @click="category = value">
                        <HlChip :active="category === value" interactive>{{ label }}</HlChip>
                    </button>
                </div>
                <div v-if="kind === 'life'" class="filters" aria-label="地区">
                    <button v-for="r in regions" :key="r" :aria-pressed="region === r" @click="region = r">
                        <HlChip :active="region === r" interactive>{{ r || '全部地区' }}</HlChip>
                    </button>
                </div>
                <div v-if="kind !== 'job'" class="filters" aria-label="标签">
                    <button v-for="t in kind === 'life' ? lifeTags : tags" :key="t" :aria-pressed="tag === t" @click="tag = tag === t ? '' : t">
                        <HlChip :active="tag === t" interactive>#{{ t }}</HlChip>
                    </button>
                </div>
                <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="fetchPage(failedPage, failedRefresh)" />
                <HlSkeleton v-if="loading && !posts.length" height="8rem" />
                <HlState v-else-if="!posts.length && !error" :title="kind === 'qa' ? '暂无问题' : '暂无内容'" description="试试其他标签，或发布第一条内容"
                    :action-label="kind === 'qa' ? '发布提问' : '发布内容'" @action="create" />
                <div v-if="posts.length && kind === 'qa'" class="cards">
                    <PostCard v-for="post in posts" :key="post.id" :post="post" @open="open" @changed="refresh" />
                </div>
                <div v-else-if="posts.length" class="cards" :class="{ photos: kind === 'life' }">
                    <a v-for="post in posts" :key="post.id" :href="router.resolve(detailPath(post.id)).href" @click="openSlip($event, post.id)">
                        <HlCard v-if="kind === 'job'" line="job" interactive class="offer">
                            <span class="monogram hl-display">{{ (post.company || post.title).slice(0, 1) }}</span>
                            <div class="slip-body">
                                <HlChip line="job" variant="minibus">{{ post.category || '求职' }}</HlChip>
                                <HlChip v-if="post.tags?.includes('内推') || post.category === '内推'" variant="sun" :tilt-seed="post.id">内推</HlChip>
                                <h2>{{ post.title }}</h2>
                                <div class="metadata"><HlChip v-for="(part, i) in [post.company, post.role, post.region].filter(Boolean)" :key="i" line="job" variant="soft">{{ part }}</HlChip></div>
                                <div class="credit"><HlAvatar :size="24" :src="post.authorAvatar" :name="post.authorName" />{{ post.authorName }} <span>♥ {{ post.likeCount || 0 }}</span></div>
                            </div>
                        </HlCard>
                        <HlCard v-else line="life" interactive class="polaroid" :style="{ '--tilt': deterministicTilt(post.id, 1.4) + 'deg' }">
                            <div class="photo">
                                <img v-if="post.images?.[0]" :src="post.images[0]" :alt="post.title" loading="lazy" />
                                <HlIcon v-else name="sparkles" :size="40" />
                                <HlChip variant="minibus" line="life">{{ post.category || '生活' }}</HlChip>
                            </div>
                            <div class="photo-meta"><span v-if="post.region">{{ post.region }}</span><HlChip v-if="post.rating != null" variant="sun">★ {{ post.rating.toFixed(1) }}</HlChip></div>
                            <h2>{{ post.title }}</h2>
                            <div class="credit"><HlAvatar :size="24" :src="post.authorAvatar" :name="post.authorName" />{{ post.authorName }} <span>♥ {{ post.likeCount || 0 }}</span></div>
                        </HlCard>
                    </a>
                </div>
                <HlInfiniteList v-if="posts.length && !error" :loading="loading" :done="done" @load="loadMore" />
            </div>
            <MyStationPanel v-if="isHome && isWideDesktop && active" />
        </div>
    </section>
</template>
<style scoped>
.square, .flow, .stream, .cards { display: grid; gap: var(--hl-space-4); min-width: 0; }
.square { padding-bottom: var(--hl-space-4); }
.bento { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: var(--hl-space-3); }
.pulse-slot { grid-column: span 5; grid-row: span 2; }
.pk-slot { grid-column: span 4; grid-row: span 2; }
.mini-tile { grid-column: span 3; min-width: 0; padding: var(--hl-space-3); }
.mini-tile h2 { margin: 0 0 var(--hl-space-2); font: 800 var(--hl-text-md) var(--hl-font-display); }
.mini-tile p { margin: 0; font-size: var(--hl-text-sm); }
.wall, .metadata, .credit, .photo-meta { display: flex; gap: var(--hl-space-2); align-items: center; flex-wrap: wrap; }
.tickets { display: grid; grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; gap: var(--hl-space-1); }
.tickets :deep(.hl-ticket) { border-radius: var(--hl-radius-sm); }
.tickets :deep(.hl-ticket__body) { padding: var(--hl-space-2) var(--hl-space-1); }
.tickets strong, .tickets span { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: var(--hl-text-xs); }
.line-hero { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--hl-space-4); }
.line-hero h1 { margin: 0; font-size: var(--hl-text-3xl); overflow-wrap: anywhere; }
.line-hero p { margin: var(--hl-space-1) 0 0; }
.line-hero form { grid-column: 1/-1; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--hl-space-2); color: var(--hl-ink); }
.ask { border: var(--hl-sticker-border); box-shadow: var(--hl-shadow-pop-sm); }
.ask form { display: grid; gap: var(--hl-space-2); }
.ask label, .ask-actions { display: flex; align-items: center; gap: var(--hl-space-2); }
.ask label { font-weight: 800; }
.ask textarea { min-height: 44px; }
.ask-actions > :last-child { margin-inline-start: auto; }
.filters { display: flex; gap: var(--hl-space-2); overflow-x: auto; padding: var(--hl-space-1); scrollbar-width: none; }
.filters::-webkit-scrollbar, .bento::-webkit-scrollbar { display: none; }
.filters button { border: 0; background: none; padding: 0; cursor: pointer; }
.offer, .polaroid { border: var(--hl-sticker-border); box-shadow: var(--hl-shadow-pop-sm); }
.cards > a, .slip-body { min-width: 0; overflow-wrap: anywhere; }
.offer { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--hl-space-4); align-items: start; }
.monogram { display: grid; place-items: center; width: var(--hl-dock-height); aspect-ratio: 1; background: var(--hl-job-fill); color: var(--hl-job-on-fill); border: var(--hl-sticker-border); border-radius: var(--hl-radius-md); font-size: var(--hl-text-2xl); }
.cards h2 { margin: var(--hl-space-2) 0; font-size: var(--hl-text-lg); }
.slip-body > .hl-chip { margin-inline-start: var(--hl-space-2); }
.metadata .hl-chip { white-space: normal; }
.credit, .photo-meta { font-size: var(--hl-text-sm); color: var(--hl-ink-2); }
.credit { margin-top: var(--hl-space-2); }
.credit > span:last-child { margin-inline-start: auto; }
.photos { grid-template-columns: repeat(3, minmax(0, 1fr)); padding: var(--hl-space-1); }
.polaroid { height: 100%; padding: var(--hl-space-2); transform: rotate(var(--tilt)); border-radius: var(--hl-radius-sm); }
.polaroid:hover, a:focus-visible .polaroid { transform: rotate(0); }
.photo { display: grid; place-items: center; position: relative; aspect-ratio: 4/3; background: var(--hl-life-soft); color: var(--hl-life-text); }
.photo img { width: 100%; height: 100%; object-fit: cover; position: absolute; inset: 0; }
.photo > .hl-minibus-tag { position: absolute; left: var(--hl-space-2); bottom: var(--hl-space-2); }
.photo-meta { justify-content: space-between; margin-top: var(--hl-space-2); }
@media (min-width: 1280px) {
    .flow.home { grid-template-columns: minmax(0, 8fr) minmax(0, 4fr); }
}
@media (max-width: 1023.98px) {
    .bento { display: grid; grid-auto-flow: column; grid-template-columns: none; grid-auto-columns: 86%; scroll-snap-type: x mandatory; overflow-x: auto; scrollbar-width: none; padding: var(--hl-space-1) var(--hl-space-2) var(--hl-space-2) var(--hl-space-1); }
    .bento > * { grid-column: auto; grid-row: auto; scroll-snap-align: start; }
    .wall a, .mini-tile h2 a, .filters button { min-height: 44px; display: inline-flex; align-items: center; }
    .ask-actions .hl-btn { min-width: 44px; }
    .photos { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--hl-space-2); }
}
@media (prefers-reduced-motion: reduce) {
    .polaroid { transform: none; }
}
</style>
