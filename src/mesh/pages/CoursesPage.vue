<script setup lang="ts">
import { onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { HlButton, HlCard, HlChip, HlCounter, HlInfiniteList, HlInput, HlSegmented, HlSelect, HlSkeleton, HlStars, HlState, navigateWithTransition, toast } from '@/design'
import { courses, type Course } from '../course-api'
import { requireSession, meshUser } from '../session'
import GroupDialog from '../components/GroupDialog.vue'
import { social, type Profile } from '../social-api'

defineOptions({ name: 'CoursesPage' })
const router = useRouter()
const scope = ref('all')
const code = ref(''), name = ref(''), sort = ref('code'), level = ref(''), subject = ref('')
const page = ref(0), total = ref(0), pages = ref(1)
const items = ref<Course[]>([]), subjects = ref<{ subject: string; total: number }[]>([])
const loading = ref(false), error = ref(''), expanded = ref(false)
const groups = ref<NonNullable<Profile['groups']>>([]), groupLoading = ref(false), groupError = ref(''), selectedGroup = ref('')
const scopes = [{ value: 'all', label: '全部课程' }, { value: 'mine', label: '我参与的' }, { value: 'groups', label: '我的组队' }]
const sorts = [{ value: 'code', label: '按代码排序' }, { value: 'rating', label: '按评分排序' }, { value: 'reviews', label: '按评价数排序' }]
const levels = [{ value: '', label: '全部' }, { value: 'UG', label: 'UG' }, { value: 'PG', label: 'PG' }]
let sequence = 0, groupSequence = 0, timer: ReturnType<typeof setTimeout> | undefined
async function load(next = 1) {
    const stamp = ++sequence
    loading.value = true
    error.value = ''
    try {
        const data = await courses.list({ code: code.value, name: name.value, sort: sort.value, level: level.value,
            subject: subject.value, mine: scope.value === 'mine', current: next, size: 24 })
        if (stamp !== sequence) return
        items.value = next === 1 ? data.records : [...new Map([...items.value, ...data.records].map(c => [c.id, c])).values()]
        total.value = data.total
        pages.value = Math.ceil(data.total / 24)
        page.value = next
    } catch (e) { if (stamp === sequence) error.value = (e as Error).message }
    finally { if (stamp === sequence) loading.value = false }
}
async function loadGroups() {
    const user = meshUser.value
    if (!user) return
    const stamp = ++groupSequence
    groupLoading.value = true
    groupError.value = ''
    try {
        const result = await social.profile(user.userId)
        if (stamp === groupSequence) groups.value = result.groups || []
    } catch (e) { if (stamp === groupSequence) groupError.value = (e as Error).message }
    finally { if (stamp === groupSequence) groupLoading.value = false }
}
function selectScope(value: string) {
    if (value === 'all' || requireSession()) scope.value = value
}
function resetList() {
    clearTimeout(timer)
    page.value = 0
    items.value = []
    void load()
}
const active = ref(true)
let mounted = false
watch([scope, sort, level, subject, () => meshUser.value?.userId], () => {
    if (!active.value) return
    clearTimeout(timer)
    ++groupSequence
    selectedGroup.value = ''
    if (!meshUser.value && scope.value !== 'all') { scope.value = 'all'; return }
    if (scope.value === 'groups') void loadGroups()
    else resetList()
}, { immediate: true })
watch([code, name], () => {
    if (!active.value) return
    ++sequence
    loading.value = true
    clearTimeout(timer)
    timer = setTimeout(resetList, 250)
})
onActivated(() => {
    active.value = true
    if (mounted) {
        if (scope.value === 'groups') void loadGroups()
        else resetList()
    }
    mounted = true
})
onDeactivated(() => {
    active.value = false
    clearTimeout(timer)
})
onBeforeUnmount(() => { active.value = false; clearTimeout(timer) })
onMounted(async () => {
    try { subjects.value = await courses.subjects() } catch (e) { toast.error((e as Error).message) }
})
function open(event: MouseEvent, id: string) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    void navigateWithTransition(router, '/courses/' + id, (event.currentTarget as HTMLElement).firstElementChild as HTMLElement)
}
function rate(c: Course) { return Math.round(100 * c.recommendCount / (c.recommendCount + c.dislikeCount)) }
</script>
<template>
    <section class="catalog" data-line="course">
        <header class="board-head">
            <div><h1>课程评价</h1><p><HlCounter :value="total" /> 门课程 · 查看评分与修课心得</p></div>
            <HlButton variant="secondary" @click="router.push('/courses/pk')">选课 PK →</HlButton>
        </header>
        <div class="toolbar">
            <HlSegmented :model-value="scope" :options="scopes" aria-label="课程范围" @update:model-value="selectScope" />
            <template v-if="scope !== 'groups'">
                <HlInput id="filter-code" v-model="code" type="search" placeholder="课程代码" />
                <HlInput id="filter-name" v-model="name" type="search" placeholder="课程名称" />
                <HlSelect id="filter-sort" v-model="sort" :options="sorts" aria-label="排序" />
                <HlSegmented v-model="level" :options="levels" aria-label="课程级别" />
                <HlButton v-if="subjects.length" size="sm" :aria-expanded="expanded" @click="expanded = !expanded">
                    {{ subject || '学科' }} {{ expanded ? '收起' : '展开' }}
                </HlButton>
            </template>
        </div>
        <template v-if="scope === 'groups'">
            <HlState v-if="groupError" kind="error" :description="groupError" action-label="重试" @action="loadGroups" />
            <HlSkeleton v-else-if="groupLoading" height="6rem" />
            <HlState v-else-if="!groups.length" title="暂无组队" description="参与课程后，可以加入或创建队伍" />
            <HlCard v-for="g in groups" v-else :key="g.id" class="group-row"><strong>{{ g.name }}</strong>
                <RouterLink :to="'/courses/' + g.courseId">查看课程</RouterLink><HlButton size="sm" @click="selectedGroup = g.id">查看小组</HlButton></HlCard>
        </template>
        <template v-else>
            <nav v-if="expanded" class="subjects" aria-label="学科">
                <button class="filter" :aria-pressed="!subject" @click="subject = ''"><HlChip :active="!subject" interactive>全部学科</HlChip></button>
                <button v-for="s in subjects" :key="s.subject" class="filter" :aria-pressed="subject === s.subject" @click="subject = s.subject">
                    <HlChip :active="subject === s.subject" interactive>{{ s.subject }}</HlChip>
                </button>
            </nav>
            <HlSkeleton v-if="loading && !items.length" height="8rem" />
            <HlState v-else-if="error && !items.length" kind="error" :description="error" action-label="重试" @action="load()" />
            <HlState v-else-if="!items.length" title="暂无匹配课程" description="试试其他关键词或筛选条件" />
            <template v-else>
                <div class="courses">
                    <a v-for="c in items" :key="c.id" :href="router.resolve('/courses/' + c.id).href" @click="open($event, c.id)">
                        <article class="course hl-numeric">
                            <span class="code hl-mono">{{ c.code }}</span>
                            <div class="name">
                                <h2>{{ c.name }}</h2>
                                <span>{{ [c.subject, c.subtitle].filter(Boolean).join(' · ') }}</span>
                            </div>
                            <div class="rating">
                                <HlStars :model-value="Number(c.rating) || 0" :size="14" />
                                <span>{{ c.reviewCount ? Number(c.rating).toFixed(1) + ' · ' + c.reviewCount + ' 条评价' : '暂无评价' }}</span>
                            </div>
                            <div v-if="c.recommendCount + c.dislikeCount > 0" class="recommend">
                                推荐率 {{ rate(c) }}%
                                <div class="track"><span :style="{ width: rate(c) + '%' }"></span></div>
                            </div>
                            <span v-else class="recommend">暂无投票</span>
                            <span class="credits">{{ c.credits }} 学分</span>
                        </article>
                    </a>
                </div>
                <HlInfiniteList :loading="loading" :done="page >= pages" :error="error" @load="!loading && load(page + 1)" />
            </template>
        </template>
        <GroupDialog v-if="selectedGroup" :id="selectedGroup" @close="selectedGroup = ''" @changed="loadGroups" />
    </section>
</template>
<style scoped>
.catalog { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; text-align: left; }
.board-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; }
.board-head > div { min-width: 0; }
.board-head h1, .board-head p { margin: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.board-head h1 { font-size: 20px; font-weight: 600; }
.board-head p { color: var(--hl-ink-3); font-size: var(--hl-text-sm); }
.toolbar, .group-row, .subjects { display: flex; align-items: center; gap: 10px; }
.group-row, .subjects { flex-wrap: wrap; }
.toolbar { overflow-x: auto; padding-block: 4px; scrollbar-width: none; }
.toolbar > * { flex: none; }
.toolbar .hl-input-wrap { flex: 1 0 124px; min-height: 36px; padding: 0 10px; }
.toolbar :deep(.hl-input), .toolbar .hl-select { font-size: 13px; }
.toolbar .hl-select { width: auto; height: 36px; padding: 0 10px; }
.filter { background: none; border: 0; padding: 0; cursor: pointer; }
.courses { overflow: hidden; background: var(--hl-surface); border: var(--hl-card-border); border-radius: var(--hl-radius-card); }
.courses > a { display: block; }
.courses > a + a { border-top: var(--hl-card-border); }
.course { display: grid; grid-template-columns: 104px minmax(0, 1fr) 136px 108px 70px; align-items: center; gap: 20px; padding: 16px 20px; font-size: 13px; color: var(--hl-ink-3); transition: background-color var(--hl-dur-press); }
.course:hover, .code { background: var(--hl-surface-sunken); }
.code { justify-self: start; padding: 3px 8px; border-radius: var(--hl-radius-sm); color: var(--hl-ink-2); overflow-wrap: anywhere; }
.name { overflow-wrap: anywhere; }
.name h2 { margin: 0 0 2px; font-size: 15px; font-weight: 600; color: var(--hl-ink); }
.course:hover h2 { color: var(--hl-accent-text); }
.rating, .recommend { display: grid; gap: 5px; color: var(--hl-ink-2); }
.track { height: 4px; background: var(--hl-stroke); border-radius: 4px; }
.track span { display: block; height: 100%; border-radius: inherit; background: var(--hl-accent); }
.credits { text-align: right; }
@media (max-width: 799px) {
    .course { grid-template-columns: minmax(0, 1fr) 100px; gap: 8px 12px; padding: 14px; }
    .credits { grid-area: 1 / 2; }
    .name { grid-column: 1 / -1; }
    .rating, .recommend { font-size: 12px; }
}
</style>
