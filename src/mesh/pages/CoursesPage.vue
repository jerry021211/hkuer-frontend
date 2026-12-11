<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { HlButton, HlCard, HlChip, HlCounter, HlField, HlInfiniteList, HlInput, HlSegmented, HlSelect, HlSkeleton, HlStars, HlState, navigateWithTransition, toast } from '@/design'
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
const levels = [['', '全部级别'], ['UG', '本科 UG'], ['PG', '研究生 PG']] as const
const visibleSubjects = computed(() => expanded.value ? subjects.value : subjects.value.slice(0, 12))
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
watch([scope, sort, level, subject, () => meshUser.value?.userId], () => {
    clearTimeout(timer)
    ++groupSequence
    selectedGroup.value = ''
    if (!meshUser.value && scope.value !== 'all') { scope.value = 'all'; return }
    if (scope.value === 'groups') void loadGroups()
    else resetList()
}, { immediate: true })
watch([code, name], () => {
    ++sequence
    loading.value = true
    clearTimeout(timer)
    timer = setTimeout(resetList, 250)
})
onBeforeUnmount(() => clearTimeout(timer))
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
        <HlCard line="course" variant="tile" filled class="hero">
            <div><h1 class="hl-display">课程库 <span><HlCounter :value="total" /> 门</span></h1><p>浏览评分、写下你的修课心得</p></div>
            <HlButton variant="sun" @click="router.push('/courses/pk')">选课 PK 擂台 →</HlButton>
        </HlCard>
        <HlSegmented :model-value="scope" :options="scopes" aria-label="课程范围" @update:model-value="selectScope" />
        <template v-if="scope === 'groups'">
            <HlState v-if="groupError" kind="error" :description="groupError" action-label="重试" @action="loadGroups" />
            <HlSkeleton v-else-if="groupLoading" height="6rem" />
            <HlState v-else-if="!groups.length" title="暂无组队" description="参与课程后，可以加入或创建队伍" />
            <HlCard v-for="g in groups" v-else :key="g.id" class="group-row"><strong>{{ g.name }}</strong>
                <RouterLink :to="'/courses/' + g.courseId">查看课程</RouterLink><HlButton size="sm" @click="selectedGroup = g.id">查看小组</HlButton></HlCard>
        </template>
        <template v-else>
            <HlCard line="course" class="filters">
                <div class="search">
                    <HlField label="课程编号" for-id="filter-code"><HlInput id="filter-code" v-model="code" type="search" placeholder="如 COMP 或 3002" /></HlField>
                    <HlField label="课程名称" for-id="filter-name"><HlInput id="filter-name" v-model="name" type="search" placeholder="如 machine learning" /></HlField>
                    <HlField label="排序" for-id="filter-sort"><HlSelect id="filter-sort" v-model="sort" :options="sorts" /></HlField>
                </div>
                <nav class="rail" aria-label="课程级别"><button v-for="[value, label] in levels" :key="value" :aria-pressed="level === value" @click="level = value">
                    <HlChip line="course" :active="level === value" interactive>{{ label }}</HlChip></button></nav>
                <nav class="rail" :class="{ expanded }" aria-label="学科"><button :aria-pressed="!subject" @click="subject = ''"><HlChip line="course" :active="!subject" interactive>全部学科</HlChip></button>
                    <button v-for="s in visibleSubjects" :key="s.subject" :aria-pressed="subject === s.subject" @click="subject = s.subject">
                        <HlChip line="course" :active="subject === s.subject" interactive>{{ s.subject }}</HlChip></button></nav>
                <HlButton v-if="subjects.length > 12" size="sm" variant="ghost" :aria-expanded="expanded" @click="expanded = !expanded">{{ expanded ? '收起' : '展开全部 (' + subjects.length + ')' }}</HlButton>
            </HlCard>
            <HlSkeleton v-if="loading && !items.length" height="8rem" />
            <HlState v-else-if="error && !items.length" kind="error" :description="error" action-label="重试" @action="load()" />
            <HlState v-else-if="!items.length" title="暂无匹配课程" description="试试其他关键词或筛选条件" />
            <template v-else>
                <div class="trades"><a v-for="c in items" :key="c.id" :href="router.resolve('/courses/' + c.id).href" @click="open($event, c.id)">
                    <HlCard line="course" interactive class="trade">
                        <header><HlChip active line="course" class="hl-mono">{{ c.code }}</HlChip><HlChip line="course" variant="soft">{{ c.subject }}</HlChip></header>
                        <h2 class="hl-display">{{ c.name }}</h2><p v-if="c.subtitle">{{ c.subtitle }}</p>
                        <div class="rating"><HlStars :model-value="Number(c.rating) || 0" /><span>{{ c.reviewCount ? Number(c.rating).toFixed(1) + ' · ' + c.reviewCount + ' 条评价' : '暂无评价' }}</span>
                            <HlChip variant="minibus" line="course">{{ c.credits }} 学分</HlChip></div>
                        <div v-if="c.recommendCount + c.dislikeCount > 0" class="power"><small>推荐率 {{ rate(c) }}%</small><progress max="100" :value="rate(c)" aria-label="推荐率" /></div>
                    </HlCard></a></div>
                <HlInfiniteList :loading="loading" :done="page >= pages" :error="error" @load="!loading && load(page + 1)" />
            </template>
        </template>
        <GroupDialog v-if="selectedGroup" :id="selectedGroup" @close="selectedGroup = ''" @changed="loadGroups" />
    </section>
</template>
<style scoped>
.catalog, .filters, .trades, .trade { display: grid; min-width: 0; gap: var(--hl-space-3); }
.catalog { gap: var(--hl-space-4); }
.catalog > .hl-segmented, .filters > button { justify-self: start; }
.hero, .trade header, .rating, .group-row { display: flex; align-items: center; flex-wrap: wrap; gap: var(--hl-space-2); }
.hero { justify-content: space-between; padding: var(--hl-space-6); }
.hero h1, .trade h2, .trade p { margin: 0; }
.hero h1 { font-size: var(--hl-text-3xl); }
.hero h1 span { font-size: var(--hl-text-lg); }
.hero p { margin: var(--hl-space-2) 0 0; }
.search { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)) minmax(0,.65fr); gap: var(--hl-space-3); }
.rail { display: flex; min-width: 0; gap: var(--hl-space-2); overflow-x: auto; scrollbar-width: none; padding: var(--hl-space-1); }
.rail::-webkit-scrollbar { display: none; }
.rail.expanded { flex-wrap: wrap; }
.rail button { background: none; border: 0; padding: 0; cursor: pointer; }
.trades { grid-template-columns: repeat(3,minmax(0,1fr)); }
.trade { align-content: start; height: 100%; border: var(--hl-sticker-border); box-shadow: var(--hl-shadow-pop-sm); overflow-wrap: anywhere; }
.trade header { justify-content: space-between; }
.trade header .hl-chip { white-space: normal; }
.trade h2 { font-size: var(--hl-text-xl); }
.trade p, .rating, .power small { color: var(--hl-ink-2); font-size: var(--hl-text-sm); }
.power { display: grid; gap: var(--hl-space-1); }
progress { width: 100%; height: var(--hl-space-2); accent-color: var(--hl-course-fill); }
@media (max-width: 1023.98px) {
    .trades { grid-template-columns: repeat(2,minmax(0,1fr)); }
    .rail button, .catalog :deep(.hl-segmented__item) { min-height: 44px; }
}
@media (max-width: 639px) { .trades, .search { grid-template-columns: minmax(0,1fr); } }
</style>
