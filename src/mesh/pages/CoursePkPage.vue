<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { currentTheme, toggleTheme, useBreakpoint, HlButton, HlCard, HlChip, HlCounter, HlIcon, HlSheet, HlSkeleton, HlStars, HlState, toast } from '@/design'
import { courses, type Course } from '../course-api'
import { requireSession } from '../session'
import CourseOpinionDialog from '../components/CourseOpinionDialog.vue'
import CourseSharePreview from '../components/CourseSharePreview.vue'

const level = ref<'UG' | 'PG'>('UG'), subject = ref(''), step = ref<'level' | 'subject' | 'vote'>('level')
const counts = ref({ UG: 0, PG: 0 }), subjects = ref<{ subject: string; total: number }[]>([])
const items = ref<Course[]>([]), index = ref(0), voted = ref(0), page = ref(1), more = ref(false)
const busy = ref(false), loadingSubjects = ref(false), savingBookmark = ref(false), error = ref('')
const showHelp = ref(false), opinion = ref(false), sharing = ref(false), preview = ref(false)
const rating = ref(0), comment = ref(''), shareRating = ref(0), shareComment = ref('')
const current = computed(() => items.value[index.value])
const dossier = ref<Course>()
const { prefersReducedMotion } = useBreakpoint()
const dx = ref(0), flying = ref(0), dragging = ref(false)
let pointer: number | null = null, startX = 0, started = 0, cardWidth = 0
let subjectRequest = 0
const levels = [
    { value: 'UG', label: '本科生', english: 'Undergraduate', range: '1xxx–4xxx' },
    { value: 'PG', label: '研究生', english: 'Postgraduate', range: '5xxx–9xxx' }
] as const
function fraction(c: Course) {
    const total = c.recommendCount + c.dislikeCount
    return total ? c.recommendCount / total : 0
}
const rankings = computed(() => items.value.filter(c => c.recommendCount + c.dislikeCount > 0)
    .sort((a, b) => fraction(b) - fraction(a)))
const metrics = computed(() => {
    const reviews = dossier.value?.reviews || []
    return ([['difficulty', '难度'], ['workload', '工作量']] as const).flatMap(([field, label]) => {
        const values = reviews.map(r => r[field]).filter(n => n > 0 && n <= 5)
        return values.length ? [{ label, score: values.reduce((sum, n) => sum + n, 0) / values.length }] : []
    })
})
async function loadCounts() {
    error.value = ''
    try {
        const [ug, pg] = await Promise.all([courses.list({ level: 'UG', size: 1 }), courses.list({ level: 'PG', size: 1 })])
        counts.value = { UG: ug.total, PG: pg.total }
    } catch (e) { if (step.value === 'level') error.value = (e as Error).message }
}
async function choose(value: 'UG' | 'PG') {
    const request = ++subjectRequest
    level.value = value
    step.value = 'subject'
    subjects.value = []
    error.value = ''
    loadingSubjects.value = true
    try {
        const data = await courses.subjects(value)
        if (request === subjectRequest) subjects.value = data
    } catch (e) { if (request === subjectRequest) error.value = (e as Error).message }
    finally { if (request === subjectRequest) loadingSubjects.value = false }
}
async function start(value: string) {
    if (busy.value || !requireSession()) return
    busy.value = true
    error.value = ''
    subject.value = value
    try {
        const data = await courses.list({ level: level.value, subject: value, current: 1, size: 50 })
        items.value = data.records
        page.value = 1
        more.value = data.pages > 1
        index.value = voted.value = rating.value = 0
        comment.value = ''
        step.value = 'vote'
        showHelp.value = !!items.value.length
    } catch (e) { error.value = (e as Error).message }
    finally { busy.value = false }
}
async function nextPage() {
    if (busy.value || !more.value) return
    busy.value = true
    error.value = ''
    try {
        const next = page.value + 1
        const data = await courses.list({ level: level.value, subject: subject.value, current: next, size: 50 })
        items.value.push(...data.records)
        page.value = next
        more.value = next < data.pages
    } catch (e) { error.value = (e as Error).message }
    finally { busy.value = false }
}
function resetDrag() { dragging.value = false; dx.value = 0; pointer = null }
async function vote(recommended: boolean | null) {
    const course = current.value
    if (!course || busy.value || savingBookmark.value || !requireSession()) { resetDrag(); return }
    const previousIndex = index.value, stars = rating.value, text = comment.value
    const field = recommended ? 'recommendCount' : 'dislikeCount'
    const oldCount = course[field]
    busy.value = true
    flying.value = recommended === null ? 0 : recommended ? 1 : -1
    resetDrag()
    if (recommended !== null) {
        voted.value++
        course[field] = oldCount + 1
    }
    index.value++
    rating.value = 0
    comment.value = ''
    try {
        if (recommended !== null) await courses.vote(course.id, recommended, stars || undefined, text)
    } catch (e) {
        course[field] = oldCount
        voted.value--
        index.value = previousIndex
        rating.value = stars
        comment.value = text
        flying.value = 0
        toast.error((e as Error).message)
        return
    } finally { busy.value = false }
    if (recommended !== null) {
        courses.detail(course.id).then(result => {
            course.recommendCount = result.recommendCount
            course.dislikeCount = result.dislikeCount
        }).catch(() => { /* Keep the committed vote until the tally is available. */ })
    }
    if (!current.value && more.value) await nextPage()
}
async function bookmark() {
    const c = current.value
    if (!c || busy.value || savingBookmark.value || !requireSession()) return
    savingBookmark.value = true
    try { await courses.action(c.id, 'bookmark', !c.bookmarked); c.bookmarked = !c.bookmarked }
    catch (e) { toast.error((e as Error).message) }
    finally { savingBookmark.value = false }
}
function down(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || pointer !== null || busy.value || savingBookmark.value) return
    const card = event.currentTarget as HTMLElement
    pointer = event.pointerId
    startX = event.clientX
    started = event.timeStamp
    cardWidth = card.offsetWidth
    dx.value = 0
    dragging.value = true
    card.setPointerCapture(event.pointerId)
}
function move(event: PointerEvent) {
    if (pointer === event.pointerId) dx.value = event.clientX - startX
}
function up(event: PointerEvent) {
    if (pointer !== event.pointerId) return
    const distance = event.clientX - startX
    const speed = Math.abs(distance) / Math.max(1, event.timeStamp - started)
    const cast = cardWidth > 0 && (Math.abs(distance) >= cardWidth * 0.3 || speed >= 0.5)
    resetDrag()
    if (cast) void vote(distance > 0)
}
function cancel(event: PointerEvent) { if (pointer === event.pointerId) resetDrag() }
function keyboard(event: KeyboardEvent) {
    if (step.value !== 'vote' || !current.value || busy.value || pointer !== null || event.defaultPrevented || event.repeat ||
        event.altKey || event.metaKey || event.ctrlKey || showHelp.value || opinion.value || preview.value ||
        document.querySelector('[role="dialog"], dialog[open]') ||
        (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.closest('input, textarea, select')))) return
    if (!['ArrowLeft', 'ArrowRight', ' '].includes(event.key)) return
    event.preventDefault()
    void vote(event.key === ' ' ? null : event.key === 'ArrowRight')
}
function saveOpinion(value: number, text: string) {
    opinion.value = false
    if (sharing.value) { shareRating.value = value; shareComment.value = text; preview.value = true }
    else { rating.value = value; comment.value = text }
}
watch(() => current.value?.id, async (id, _, onCleanup) => {
    let active = true
    onCleanup(() => { active = false })
    dossier.value = undefined
    shareRating.value = 0
    shareComment.value = ''
    preview.value = opinion.value = false
    if (!id) return
    try { const data = await courses.detail(id); if (active) dossier.value = data }
    catch { /* Voting does not require optional review notes. */ }
})
onMounted(() => { window.addEventListener('keydown', keyboard); void loadCounts() })
onBeforeUnmount(() => window.removeEventListener('keydown', keyboard))
</script>
<template>
    <section class="arcade" data-line="course">
        <header class="arcade-bar"><RouterLink to="/courses">← 返回课程库</RouterLink>
            <strong class="hl-display">选课 PK<span v-if="step === 'vote'"> · {{ subject || '全部学科' }}</span></strong>
            <HlButton icon-only :aria-label="currentTheme === 'dark' ? '切换浅色主题' : '切换深色主题'" @click="toggleTheme"><HlIcon :name="currentTheme === 'dark' ? 'sun' : 'moon'" /></HlButton></header>
        <div v-if="step === 'level'" class="setup">
            <h1 class="hl-display">选择你的学历身份</h1><p>为你匹配对应级别的课程</p>
            <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="loadCounts" />
            <div class="level-grid"><HlCard v-for="l in levels" :key="l.value" :line="l.value === 'UG' ? 'course' : 'rental'" variant="tile" filled interactive class="level-card">
                <button @click="choose(l.value)"><small class="hl-mono">{{ l.english }} · {{ l.range }}</small><strong class="hl-display">{{ l.label }}</strong>
                    <span><HlCounter :value="counts[l.value]" /> 门课 →</span></button></HlCard></div>
            <small>身份仅用于课程匹配，不会限制你的投票权限</small>
        </div>
        <div v-else-if="step === 'subject'" class="setup">
            <HlButton size="sm" :disabled="busy" @click="step = 'level'; error = ''; subjectRequest++">← 更换学历身份</HlButton>
            <h1 class="hl-display">选择你感兴趣的学科</h1><p>从熟悉的领域开始，分享你的真实体验</p>
            <p v-if="error" role="alert">{{ error }} <HlButton size="sm" @click="choose(level)">刷新学科</HlButton></p>
            <HlSkeleton v-if="loadingSubjects" height="5rem" />
            <div class="subjects"><button :disabled="busy" @click="start('')"><HlChip line="course" active interactive>全部学科 · {{ counts[level] }}</HlChip></button>
                <button v-for="s in subjects" :key="s.subject" :disabled="busy" @click="start(s.subject)"><HlChip line="course" :tilt-seed="s.subject" interactive>{{ s.subject }} · {{ s.total }}</HlChip></button></div>
        </div>
        <div v-else class="arena" :class="{ finished: !current && !more && !busy }">
            <div class="play">
                <div v-if="current" class="progress-line"><span>{{ level === 'UG' ? '本科' : '研究生' }} · {{ subject || '全部学科' }}</span><span class="hl-mono">{{ index + 1 }} / {{ items.length }}{{ more ? '+' : '' }}</span></div>
                <div v-if="current || busy" class="deck" :style="{ '--throw': flying }">
                    <div class="back-card far" aria-hidden="true"></div><div class="back-card near" aria-hidden="true"></div>
                    <Transition name="deal">
                        <article v-if="current" :key="current.id" class="face" :class="{ dragging }"
                            :style="{ transform: prefersReducedMotion ? undefined : 'translateX(' + dx + 'px) rotate(' + dx / 18 + 'deg)' }"
                            @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="cancel" @lostpointercapture="cancel">
                            <div class="card-top"><span class="hl-mono">{{ current.code }}</span><HlIcon name="book" /></div>
                            <h2 class="hl-display">{{ current.name }}</h2><p v-if="current.subtitle" class="subtitle">{{ current.subtitle }}</p>
                            <div class="stats"><HlChip line="course" variant="soft">{{ current.credits }} 学分</HlChip><span v-if="current.rating">★ {{ Number(current.rating).toFixed(1) }}</span></div>
                            <div v-for="m in metrics" :key="m.label" class="meter"><small>{{ m.label }} · {{ m.score.toFixed(1) }} / 5</small>
                                <div><i :style="{ width: m.score * 20 + '%' }" /></div></div>
                            <div v-if="dossier?.voteNotes?.length" class="notes">
                                <blockquote v-for="(note, n) in dossier.voteNotes" :key="n"><HlStars v-if="note.rating" :model-value="note.rating" /><p>{{ note.content }}</p><cite>{{ note.authorName }}</cite></blockquote>
                            </div>
                            <div class="tally"><div><span>{{ current.dislikeCount }} 人劝退</span><span>{{ current.recommendCount }} 人推荐</span></div>
                                <div class="ratio"><i :style="{ width: (current.recommendCount + current.dislikeCount ? fraction(current) * 100 : 50) + '%' }" /></div></div>
                            <span v-if="Math.abs(dx) > 24" class="vote-stamp" :class="{ yes: dx > 0 }">{{ dx > 0 ? '✓ 推荐' : '✗ 劝退' }}</span>
                        </article>
                    </Transition>
                </div>
                <div v-if="current" class="console">
                    <HlChip :key="voted" variant="sun" class="combo hl-mono" :class="{ 'hl-anim-ding': voted }">连投 ×{{ voted }}</HlChip>
                    <div class="vote-buttons">
                        <HlButton variant="line" data-line="life" class="reject" aria-label="劝退" :disabled="busy || savingBookmark" @click="vote(false)">✗</HlButton>
                        <HlButton variant="line" data-line="qa" class="recommend" aria-label="推荐" :disabled="busy || savingBookmark" @click="vote(true)">✓</HlButton></div>
                    <div class="tools"><HlButton size="sm" :aria-pressed="!!current.bookmarked" :disabled="busy || savingBookmark" @click="bookmark">{{ current.bookmarked ? '已收藏' : '收藏课程' }}</HlButton>
                        <HlButton size="sm" :disabled="busy || savingBookmark" @click="vote(null)">跳过</HlButton>
                        <HlButton size="sm" :disabled="busy" @click="sharing = false; opinion = true">{{ rating ? '已打分 ' + rating + ' 星' : '打分' }}</HlButton>
                        <HlButton size="sm" :disabled="busy" @click="sharing = true; opinion = true">分享</HlButton></div>
                    <HlButton size="sm" variant="ghost" @click="showHelp = true">使用说明</HlButton>
                </div>
                <p v-else-if="busy" role="status">正在加载…</p>
                <HlState v-else-if="more" kind="error" :description="error || '请重试加载下一组课程'" action-label="重试加载" @action="nextPage" />
                <HlCard v-else variant="tile" class="summary"><HlIcon name="check" /><h1 class="hl-display">本轮投票完成</h1>
                    <HlChip variant="sun">连投 ×{{ voted }}</HlChip><p>你为 {{ voted }} 门课程提供了建议</p>
                    <HlButton @click="step = 'level'">重新选择课程</HlButton></HlCard>
            </div>
            <HlCard variant="tile" class="leaderboard"><h2 class="hl-display">好评率排行</h2>
                <TransitionGroup tag="ol" name="hl-flip">
                    <li v-for="(c, i) in rankings" :key="c.id"><RouterLink :to="'/courses/' + c.id">
                        <span class="hl-mono">{{ i + 1 }}</span><strong>{{ c.code }}</strong><b class="hl-mono">{{ Math.round(fraction(c) * 100) }}%</b></RouterLink></li>
                </TransitionGroup><p v-if="!rankings.length">暂无投票记录</p>
            </HlCard>
        </div>
        <HlSheet :open="showHelp" title="使用说明" @close="showHelp = false">
            <div class="help"><p>右滑推荐，左滑劝退。也可以使用方向键投票，按空格跳过。</p>
                <p>先打分、写点评，再滑动提交。收藏课程可留待选课时查看，分享按钮可以生成带二维码的课程卡片。</p>
                <HlButton variant="primary" @click="showHelp = false">知道了，开始投票</HlButton></div>
        </HlSheet>
        <CourseOpinionDialog v-if="current" v-model:open="opinion" :code="current.code" :share="sharing" :rating="sharing ? shareRating : rating"
            :comment="sharing ? shareComment : comment" @save="saveOpinion" />
        <CourseSharePreview v-if="current" v-model:open="preview" :course="current" :rating="shareRating" :comment="shareComment" />
    </section>
</template>
<style scoped>
.arcade { min-height: 100dvh; overflow-x: clip; padding: var(--hl-space-4); color: var(--hl-ink); background: radial-gradient(ellipse at 50% 20%, var(--hl-course-soft), transparent 65%), radial-gradient(var(--hl-dot) 1px, transparent 1px) 0 0 / var(--hl-space-5) var(--hl-space-5), var(--hl-canvas); }
.arcade-bar { display: flex; align-items: center; justify-content: space-between; gap: var(--hl-space-2); max-width: 64rem; margin: 0 auto var(--hl-space-5); }
.arcade-bar a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 700; }
.arcade-bar strong { font-size: var(--hl-text-lg); overflow-wrap: anywhere; }
.setup, .play, .console, .help, .summary { display: grid; gap: var(--hl-space-3); min-width: 0; }
.setup { max-width: 48rem; margin: var(--hl-space-8) auto; }
.setup > button { justify-self: start; }
.setup h1, .setup p, .summary h1, .summary p, .help p { margin: 0; }
.level-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: var(--hl-space-4); }
.level-card { padding: 0; }
.level-card button { display: grid; width: 100%; gap: var(--hl-space-4); padding: var(--hl-space-5); border: 0; background: none; text-align: start; font: inherit; cursor: pointer; }
.level-card strong { font-size: var(--hl-text-2xl); }
.subjects, .tools, .vote-buttons, .stats { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: var(--hl-space-2); }
.subjects { justify-content: flex-start; }
.subjects button { padding: 0; background: none; border: 0; min-height: 44px; cursor: pointer; }
.arena { display: grid; max-width: 58rem; margin: var(--hl-space-6) auto; gap: var(--hl-space-6); align-items: start; }
.play { max-width: 32rem; width: 100%; margin: auto; }
.progress-line, .card-top, .tally > div:first-child { display: flex; justify-content: space-between; gap: var(--hl-space-2); font-size: var(--hl-text-sm); }
.deck { position: relative; margin: var(--hl-space-3) var(--hl-space-6) var(--hl-space-2) var(--hl-space-2); isolation: isolate; }
.back-card, .face { border-radius: var(--hl-radius-card); border: var(--hl-border-w) solid var(--hl-course-fill); }
.back-card { position: absolute; inset: var(--hl-space-1) 0; transform-origin: center bottom; pointer-events: none; }
.far { transform: translateX(var(--hl-space-3)) rotate(6deg) scale(.93); background: var(--hl-qa-soft); border-color: var(--hl-qa-text); opacity: .55; }
.near { transform: translateX(var(--hl-space-2)) rotate(3deg) scale(.97); background: var(--hl-life-soft); border-color: var(--hl-life-fill); opacity: .8; }
.face { position: relative; display: flex; flex-direction: column; gap: var(--hl-space-3); min-height: 18rem; padding: var(--hl-space-5); overflow-wrap: anywhere; touch-action: pan-y; user-select: none; cursor: grab; background: linear-gradient(135deg, var(--hl-surface-raised) 55%, var(--hl-course-soft)), var(--hl-surface); box-shadow: 0 0 var(--hl-space-4) var(--hl-course-soft), var(--hl-shadow-pop-sm); transition: transform var(--hl-dur-state) var(--hl-ease-out); }
.face.dragging { transition: none; cursor: grabbing; }
.card-top { align-items: center; color: var(--hl-course-text); font-weight: 900; font-size: var(--hl-text-xl); }
.face h2, .face p, .notes blockquote { margin: 0; }
.face h2 { font-size: var(--hl-text-2xl); }
.subtitle, .progress-line, .tally, .meter small, .notes cite { color: var(--hl-ink-2); }
.stats { justify-content: flex-start; font-weight: 800; }
.notes { max-height: 7rem; overflow-y: auto; scrollbar-width: thin; }
.notes blockquote { border-inline-start: var(--hl-border-w) solid var(--hl-course-fill); padding-inline-start: var(--hl-space-2); margin-bottom: var(--hl-space-2); }
.notes cite { font-size: var(--hl-text-xs); }
.tally { margin-top: auto; padding-top: var(--hl-space-3); }
.ratio, .meter > div { height: var(--hl-space-2); border-radius: var(--hl-radius-pill); overflow: hidden; background: var(--hl-life-fill); }
.ratio i, .meter i { display: block; height: 100%; background: var(--hl-qa-fill); }
.meter > div { background: var(--hl-surface-sunken); }
.meter i { background: var(--hl-life-fill); }
.meter + .meter i { background: var(--hl-job-fill); }
.vote-stamp { position: absolute; right: var(--hl-space-3); bottom: var(--hl-space-6); transform: rotate(-9deg); border: var(--hl-border-w) solid currentColor; border-radius: var(--hl-radius-sm); padding: var(--hl-space-1) var(--hl-space-3); background: var(--hl-surface); color: var(--hl-life-text); font-size: var(--hl-text-xl); font-weight: 900; }
.vote-stamp.yes { color: var(--hl-qa-text); }
.console, .summary { justify-items: center; text-align: center; }
.combo { box-shadow: var(--hl-shadow-pop-sm); }
.vote-buttons { gap: var(--hl-space-5); }
.vote-buttons button { width: var(--hl-tabbar-height); height: var(--hl-tabbar-height); padding: 0; font-size: var(--hl-text-3xl); border-radius: var(--hl-radius-pill); }
.leaderboard { min-width: 0; }
.leaderboard h2 { margin: 0 0 var(--hl-space-2); font-size: var(--hl-text-lg); }
.leaderboard ol { list-style: none; margin: 0; padding: 0; max-height: 56dvh; overflow: auto; }
.leaderboard a { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: var(--hl-space-3); padding: var(--hl-space-2); min-height: 44px; border-bottom: var(--hl-card-border); }
.leaderboard b { color: var(--hl-course-text); }
.hl-flip-move, .hl-flip-enter-active { transition: transform var(--hl-dur-space) var(--hl-ease-out), opacity var(--hl-dur-space); }
.hl-flip-enter-from { opacity: 0; transform: translateY(var(--hl-space-2)); }
.deal-leave-active { position: absolute; inset: 0; z-index: 2; pointer-events: none; animation: cast var(--hl-dur-space) var(--hl-ease-out) forwards; }
@keyframes cast { to { transform: translateX(calc(var(--throw) * 85%)) rotate(calc(var(--throw) * 16deg)); opacity: 0; } }
.setup [role="alert"] { color: var(--hl-danger-text); }
@media (min-width: 1024px) { .arena { grid-template-columns: minmax(0, 1fr) 320px; } }
@media (max-width: 1023.98px) {
    .arena:not(.finished) .leaderboard ol { display: flex; gap: var(--hl-space-2); overflow-x: auto; scrollbar-width: none; }
    .arena:not(.finished) .leaderboard a { white-space: nowrap; }
}
@media (max-width: 639px) { .level-grid { grid-template-columns: 1fr; } .arcade { padding: var(--hl-space-3); } .arcade-bar strong { font-size: var(--hl-text-md); } }
@media (prefers-reduced-motion: reduce) {
    .face, .deal-leave-active, .hl-flip-move, .hl-flip-enter-active { animation: none; transition: none; }
    .hl-flip-enter-from { transform: none; }
}
</style>
