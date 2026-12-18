<script setup lang="ts">
import { computed, ref, reactive, watch } from 'vue'
import { useRoute } from 'vue-router'
import { HlCard, HlButton, HlChip, HlSegmented, HlStars, HlSheet, HlField, HlInput, HlTextarea, HlSelect, HlSwitch, HlSkeleton, HlState, HlIcon, toast } from '@/design'
import { vInputRules } from '../components/AuthDialog.vue'
import { courses, type Course } from '../course-api'
import { requireSession, meshUser } from '../session'
import { contentApi, type MeshPost } from '../api'
import ReportAction from '../components/ReportAction.vue'
import GroupDialog from '../components/GroupDialog.vue'
import GroupFields from '../components/GroupFields.vue'
const route = useRoute(),
    id = String(route.params.id),
    course = ref<Course>(),
    tab = ref('reviews'),
    error = ref(''),
    showReview = ref(false),
    showGroup = ref(false),
    showMaterial = ref(false),
    uploadingMaterial = ref(false),
    busy = ref(false),
    questions = ref<MeshPost[]>([])
const review = reactive({
    semester: '',
    overall: 0,
    difficulty: 0,
    workload: 0,
    teaching: 0,
    examDifficulty: 0,
    midterm: null as boolean | null,
    finalExam: null as boolean | null,
    openBook: null as boolean | null,
    content: '',
    anonymous: false
})
const dimensions = [
    ['overall', '总体评分'],
    ['difficulty', '难度'],
    ['workload', '工作量'],
    ['teaching', '教学质量'],
    ['examDifficulty', '考试难度']
] as const
const group = reactive({ name: '', description: '', capacity: 4, skills:[] as string[], wechat:'', contactNote:'' }),
    material = reactive({ title: '', category: 'notes', url: '' })
const materialCategory = ref('')
const selectedGroup = ref('')
const tabs = [{ value: 'reviews', label: '评价' }, { value: 'materials', label: '文件' }, { value: 'groups', label: '小组' }, { value: 'qa', label: '问答' }]
const exams = [['midterm', '期中考'], ['finalExam', '期末考'], ['openBook', '开卷']] as const
const materialCategories = [['','全部'],['pastpaper','历年考卷'],['slides','课件'],['openbook','开卷资料'],['notes','笔记'],['other','其他']] as const
const filteredMaterials = computed(() => course.value?.materials.filter(m => !materialCategory.value || m.category===materialCategory.value) || [])
const currentAcademicYear = new Date().getFullYear()
const semesterYears = Array.from({length:4}, (_, i) => currentAcademicYear - i)
const semesters = semesterYears.flatMap(year => [`${year}-${year+1} Sem 2`, `${year}-${year+1} Sem 1`])
const distribution = computed(() =>
    [5, 4, 3, 2, 1].map((score) => ({
        score,
        count: course.value?.reviews.filter((r) => r.overall === score).length || 0
    }))
)
let sequence = 0
async function load() {
    const stamp = ++sequence
    try {
        const result = await courses.detail(id)
        if (stamp !== sequence) return
        course.value = result
        error.value = ''
    } catch (e) {
        if (stamp === sequence) error.value = (e as Error).message
    }
}
watch(() => meshUser.value?.userId, load, { immediate: true })
async function action(kind: string, enabled: boolean) {
    if (!requireSession()) return
    try {
        await courses.action(id, kind, enabled)
        await load()
    } catch (e) {
        toast.error((e as Error).message)
    }
}
async function submit(type: string) {
    if (!requireSession() || busy.value || uploadingMaterial.value) return
    busy.value = true
    try {
        if (type === 'review') {
            await courses.review(id, review)
            showReview.value = false
        } else if (type === 'group') {
            await courses.group(id, group)
            showGroup.value = false
            Object.assign(group,{name:'',description:'',capacity:4,skills:[],wechat:'',contactNote:''})
        } else {
            await courses.material(id, material)
            showMaterial.value = false
            Object.assign(material,{title:'',category:'notes',url:''})
        }
        await load()
        toast.success('已保存')
    } catch (e) {
        toast.error((e as Error).message)
    } finally {
        busy.value = false
    }
}
let qaSequence = 0
async function changeTab(value: string) {
    tab.value = value
    if (value === 'qa') {
        const stamp = ++qaSequence
        try {
            const data = await contentApi.list({ kind: 'qa', courseId: id })
            if (stamp === qaSequence) questions.value = data.records
        } catch (e) { if (stamp === qaSequence) toast.error((e as Error).message) }
    }
}
async function joinGroup(groupId: string, enabled: boolean) {
    if (!requireSession()) return
    try {
        await courses.joinGroup(groupId, enabled)
        await load()
    } catch (e) {
        toast.error((e as Error).message)
    }
}
async function uploadMaterial(e: Event) {
    const input=e.target as HTMLInputElement,file = input.files?.[0]
    if (!file || uploadingMaterial.value) return
    if(file.size>20*1024*1024||!file.name.toLowerCase().endsWith('.pdf')){toast.error('请选择 20MB 以内的 PDF 文件');input.value='';return}
    uploadingMaterial.value=true
    const data = new FormData()
    data.append('file', file)
    try {
        const { api } = await import('@/utils/request')
        material.url = await api.post<string>('/java/mesh/files/upload', data, {
            headers: { 'Content-Type': 'multipart/form-data' }
        })
        if (!material.title) material.title = file.name
    } catch (e) {
        toast.error((e as Error).message)
    } finally {uploadingMaterial.value=false;input.value=''}
}
</script>
<template>
    <section class="dossier" data-line="course">
        <RouterLink class="back" to="/courses">← 返回课程库</RouterLink>
        <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="load" />
        <HlSkeleton v-else-if="!course" height="12rem" />
        <template v-else>
            <HlCard line="course" class="mast">
                <div class="row"><HlChip class="hl-mono">{{ course.code }}</HlChip><HlChip variant="minibus" line="course">{{ course.subject }}</HlChip><span>{{ course.credits }} 学分</span></div>
                <h1 class="hl-display">{{ course.name }}</h1><p>{{ course.subtitle }}</p>
                <div class="row"><HlButton @click="action('join', !course.participating)"><HlIcon name="plus" />{{ course.participating ? '已参与' : '参与课程' }}</HlButton>
                    <HlButton variant="primary" @click="requireSession() && (showReview = true)"><HlIcon name="edit" />写评价</HlButton></div>
                <div class="grade">
                    <div class="score"><strong class="hl-display">{{ course.reviewCount ? Number(course.rating).toFixed(1) : '–' }}</strong>
                        <HlStars :model-value="Number(course.rating) || 0" /><small>{{ course.reviewCount }} 条评价 · {{ course.participantCount }} 人参与</small></div>
                    <div class="histogram" aria-label="评分分布"><div v-for="d in distribution" :key="d.score" class="bin">
                        <span>{{ d.score }} 星</span><span class="track"><i :style="{ width: (course.reviewCount ? Math.min(100, d.count * 100 / course.reviewCount) : 0) + '%' }" /></span><b class="hl-mono">{{ d.count }}</b></div></div>
                    <div class="exams"><HlChip v-for="[key, label] in exams" :key="key" variant="soft" line="course">
                        {{ label }} · {{ key === 'openBook' ? '是' : '有' }} {{ course.reviews.filter(r => r[key] === true).length }} /
                        {{ key === 'openBook' ? '否' : '无' }} {{ course.reviews.filter(r => r[key] === false).length }}</HlChip></div>
                </div>
            </HlCard>
            <HlSegmented :model-value="tab" :options="tabs" aria-label="课程档案" @update:model-value="changeTab" />
            <HlCard v-if="tab === 'reviews'" class="section">
                <header><h2>修课评价 <small>{{ course.reviews.length }}</small></h2>
                    <HlButton size="sm" variant="primary" @click="requireSession() && (showReview = true)">写评价</HlButton></header>
                <HlState v-if="!course.reviews.length" title="暂无评价" description="分享你的修课体验，帮助同学选课" action-label="写第一篇评价" @action="requireSession() && (showReview = true)" />
                <HlCard v-for="r in course.reviews" :key="r.id" class="review">
                    <header><strong>{{ r.authorName }}</strong><small>{{ r.semester }}</small></header><HlStars :model-value="r.overall" />
                    <p class="body-copy">{{ r.content }}</p><ReportAction :id="r.id" type="COURSE_REVIEW" />
                </HlCard>
            </HlCard>
            <HlCard v-else-if="tab === 'materials'" class="section">
                <header><h2>课程资料 <small>{{ course.materials.length }}</small></h2>
                    <HlButton v-if="course.participating" size="sm" variant="primary" @click="requireSession() && (showMaterial = true)">上传资料</HlButton></header>
                <div class="row choices"><button v-for="[value, label] in materialCategories" :key="value" :aria-pressed="materialCategory === value" @click="materialCategory = value">
                    <HlChip line="course" :active="materialCategory === value" interactive>{{ label }}</HlChip></button></div>
                <p v-if="!filteredMaterials.length">暂无资料</p>
                <div v-for="m in filteredMaterials" :key="m.id" class="file-row">
                    <a :href="m.url" target="_blank" rel="noopener noreferrer"><HlIcon name="document" /> {{ m.title }}</a>
                    <HlChip variant="soft" line="course">{{ materialCategories.find(c => c[0] === m.category)?.[1] || m.category }}</HlChip>
                    <ReportAction :id="m.id" type="COURSE_MATERIAL" /></div>
            </HlCard>
            <HlCard v-else-if="tab === 'groups'" class="section">
                <header><h2>组队区 <small>{{ course.groups.length }}</small></h2>
                    <HlButton v-if="course.participating" size="sm" variant="primary" @click="requireSession() && (showGroup = true)">创建队伍</HlButton>
                    <small v-else>参与课程后才能组队</small></header>
                <p v-if="!course.groups.length">暂无队伍</p>
                <HlCard v-for="g in course.groups" :key="g.id">
                    <header><strong>{{ g.name }}</strong><small>{{ g.memberCount }} / {{ g.capacity }} 人</small></header>
                    <p class="body-copy">{{ g.description }}</p>
                    <div class="row"><HlChip v-for="skill in g.skills" :key="skill" variant="soft" line="course">{{ skill }}</HlChip>
                        <HlButton v-if="g.joined" size="sm" @click="selectedGroup = g.id">{{ g.own ? '管理小组' : '查看小组' }}</HlButton>
                        <HlButton v-else size="sm" :disabled="!course.participating || g.memberCount >= g.capacity" @click="joinGroup(g.id, true)">{{ g.memberCount >= g.capacity ? '人数已满' : '加入小组' }}</HlButton></div>
                </HlCard>
            </HlCard>
            <HlCard v-else class="section"><header><h2>课程问答</h2>
                <RouterLink class="ask" :to="{ path: '/create/qa', query: { course: id, code: course.code } }">＋ 提问</RouterLink></header>
                <RouterLink v-for="q in questions" :key="q.id" class="file-row" :to="'/question/' + q.id">{{ q.title }}</RouterLink>
                <p v-if="!questions.length">暂无问题</p>
            </HlCard>
        </template>
        <HlSheet :open="showReview" :closable="!busy" :title="'写评价 · ' + (course?.code || '')" @close="showReview = false">
            <form class="entry" @submit.prevent="submit('review')">
                <div v-for="[key, label] in dimensions" :key="key" class="dimension" role="group" :aria-label="label">
                    <strong>{{ label }}</strong><HlStars :model-value="review[key]" interactive :size="key === 'overall' ? 26 : 20" @update:model-value="review[key] = review[key] === $event ? 0 : $event" />
                </div>
                <HlField label="修读学期" for-id="review-semester"><HlSelect id="review-semester" v-model="review.semester" placeholder="不填写" :options="semesters.map(value => ({ value, label: value }))" /></HlField>
                <div v-for="[key, label] in exams" :key="key" class="dimension"><span>{{ label }}</span>
                    <HlSegmented :aria-label="label" :model-value="String(review[key])" :options="[{ value: 'true', label: key === 'openBook' ? '是' : '有' }, { value: 'false', label: key === 'openBook' ? '否' : '没有' }]"
                        @update:model-value="review[key] = $event === 'true'" /></div>
                <HlField label="评价内容" for-id="review-content" :counter="review.content.length + ' / 1000'"><HlTextarea id="review-content" v-model="review.content" :maxlength="1000" placeholder="分享你的修课体验、对选课的建议…" /></HlField>
                <HlSwitch v-model="review.anonymous" label="匿名发布" />
                <footer><HlButton :disabled="busy" @click="showReview = false">取消</HlButton><HlButton type="submit" variant="primary" :loading="busy" :disabled="!review.overall">发布评价</HlButton></footer>
            </form>
        </HlSheet>
        <GroupDialog v-if="selectedGroup" :id="selectedGroup" @close="selectedGroup = ''" @changed="load" />
        <HlSheet :open="showGroup" :closable="!busy" title="创建队伍" max-width="448px" @close="showGroup = false">
            <form class="entry" @submit.prevent="submit('group')"><GroupFields :form="group" /><footer><HlButton :disabled="busy" @click="showGroup = false">取消</HlButton>
                <HlButton variant="primary" type="submit" :loading="busy" :disabled="!group.name.trim()">发布队伍</HlButton></footer></form>
        </HlSheet>
        <HlSheet :open="showMaterial" :closable="!busy && !uploadingMaterial" title="分享课程资料" @close="showMaterial = false">
            <form class="entry" @submit.prevent="submit('material')">
                <HlField label="资料名称" for-id="material-title" required><HlInput id="material-title" v-model="material.title" v-input-rules="{ required: '' }" :maxlength="200" /></HlField>
                <HlField label="分类" for-id="material-kind"><HlSelect id="material-kind" v-model="material.category" :options="materialCategories.slice(1).map(([value,label]) => ({ value,label }))" /></HlField>
                <HlField label="上传 PDF（20MB 以内）" for-id="material-file"><input id="material-file" type="file" accept="application/pdf" :disabled="uploadingMaterial || busy" @change="uploadMaterial" />
                    <small v-if="uploadingMaterial" role="status">文件上传中…</small></HlField>
                <HlField label="或填写资料链接" for-id="material-url"><HlInput id="material-url" v-model="material.url" :disabled="uploadingMaterial" v-input-rules="{ required: '' }" placeholder="https://" /></HlField>
                <HlButton type="submit" variant="primary" :loading="busy" :disabled="uploadingMaterial || !material.url.trim() || !material.title.trim()">分享资料</HlButton>
            </form>
        </HlSheet>
    </section>
</template>
<style scoped>
.dossier, .mast, .grade, .section, .entry, .histogram, .score, .exams { display: grid; min-width: 0; gap: var(--hl-space-3); }
.dossier { max-width: 780px; margin: auto; text-align: left; grid-template-columns: minmax(0, 1fr); gap: var(--hl-space-4); overflow-wrap: anywhere; }
.back, .ask { display: inline-flex; align-items: center; min-height: 44px; font-size: 14px; font-weight: 500; }
.dossier > .hl-segmented, .back { justify-self: start; }
.row, .section header, .file-row, .entry footer, .dimension { display: flex; align-items: center; flex-wrap: wrap; gap: var(--hl-space-2); }
.section header, .dimension { justify-content: space-between; }
.entry footer { justify-content: flex-end; }
.dossier h1, .dossier h2, .mast p, .section > p { margin: 0; }
.mast h1 { font-size: 24px; line-height: 1.4; font-weight: 600; }
.mast p { font-size: 16px; color: var(--hl-ink-2); }
.mast p:empty { display: none; }
.grade { border-top: var(--hl-card-border); padding-top: 16px; }
.section > .hl-card { border: 0; border-top: var(--hl-card-border); border-radius: 0; padding: 16px 0 0; }
.section strong, .section h2, .bin b, .dimension strong { font-weight: 600; }
.histogram { gap: 4px; }
.section h2 { font-size: var(--hl-text-xl); }
.grade { grid-template-columns: minmax(0,.9fr) minmax(0,1.5fr) minmax(0,1fr); align-items: center; gap: var(--hl-space-5); }
.score { justify-items: start; gap: var(--hl-space-1); }
.score strong { font-size: var(--hl-text-4xl); }
.dossier small { font-size: var(--hl-text-sm); color: var(--hl-ink-2); }
.bin { display: grid; grid-template-columns: auto 1fr auto; gap: var(--hl-space-2); align-items: center; font-size: var(--hl-text-sm); }
.track, .track i { display: block; height: 5px; border-radius: var(--hl-radius-pill); background: var(--hl-surface-sunken); }
.track i { background: var(--hl-sun); }
.exams { justify-items: start; }
.body-copy { font-size: 16px; line-height: 1.75; white-space: pre-wrap; }
.choices button { background: none; border: 0; padding: 0; cursor: pointer; }
.file-row { padding: var(--hl-space-2); border-top: var(--hl-card-border); }
.file-row a { flex: 1; }
.ask { color: var(--hl-accent-text); }
.entry input[type=file] { width: 100%; padding: var(--hl-space-2); border: var(--hl-card-border); border-radius: var(--hl-radius-sm); }
@media (max-width: 1023.98px) {
    .entry :deep(.hl-stars__btn), .choices button { min-width: 44px; min-height: 44px; }
}
@media (max-width: 740px) { .grade { grid-template-columns: minmax(0,1fr); } .exams { display: flex; flex-wrap: wrap; } }
</style>
