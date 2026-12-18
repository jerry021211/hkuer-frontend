<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HlButton, HlCard, HlCheckbox, HlChip, HlField, HlIcon, HlImage, HlInput, HlStars, HlTextarea, toast } from '@/design'
import { vInputRules } from '../components/AuthDialog.vue'
import { contentApi, type MeshPost } from '../api'
import { requireSession } from '../session'
import Payment from '@/components/Payment/index.vue'
import CreateTabs from '../components/CreateTabs.vue'
import { submissionKey } from '../moderation'
const requestKey = submissionKey()
const props = defineProps<{ initial?: MeshPost }>()
const route = useRoute(),
    router = useRouter(),
    kind = computed(() => props.initial?.kind || String(route.params.kind || 'qa'))
const title = ref(''),
    content = ref(''),
    tags = ref<string[]>(route.query.code ? [String(route.query.code)] : []),
    images = ref<string[]>([]),
    anonymous = ref(false),
    category = ref('求职经验'),
    company = ref(''),
    role = ref(''),
    region = ref(''),
    rating = ref(0),
    busy = ref(false),
    uploading = ref(false),
    error = ref(''),
    pendingId = ref(''),
    appeal = ref('')
if (props.initial) {
    const p = props.initial
    title.value=p.title; content.value=p.content; tags.value=[...p.tags]; images.value=[...p.images]
    anonymous.value=!!p.anonymous; category.value=p.category || ''; company.value=p.company || ''
    role.value=p.role || ''; region.value=p.region || ''; rating.value=p.rating || 0
}
const maxImages = computed(() => kind.value === 'qa' ? 2 : 9)
const maxTags = computed(() => kind.value === 'life' ? 10 : 5)
const maxTitle = computed(() => kind.value === 'qa' ? 200 : 100)
const line = computed(() => kind.value === 'job' ? 'job' : kind.value === 'life' ? 'life' : 'qa')
const customTag = ref('')
const jobTypes = [['求职经验', '求职经验'], ['内推', '内推机会'], ['招聘', '岗位信息'], ['简历', '简历互评'], ['行业资讯', '行业洞察']] as const
const presets = [
    '内推',
    'CDS',
    '校招',
    '这课咋样',
    '选课',
    '秋招',
    '实习',
    'AI',
    '美食',
    '应届生',
    '毕业',
    '深圳',
    '实习毕业',
    '港大'
]
const suggestions = computed(() => kind.value === 'qa'
    ? ['选课', '实习', '课程', '考试', 'GPA', '编程', '毕业', '奖学金', '宿舍', '社团', '交换生']
    : kind.value === 'life' ? ['美食', '攻略', '打卡', '租房', '银行卡', '拍照', 'hiking', '新生', '健身', '校园', '周末', '探店'] : presets)
const tagChoices = computed(() => [...new Set([...suggestions.value, ...tags.value])])
const canSubmit = computed(() => !busy.value && !uploading.value && !pendingId.value && !!title.value.trim()
    && (kind.value === 'qa' ? tags.value.length > 0 : content.value.length > 0)
    && (kind.value !== 'life' || images.value.length > 0))
function toggleTag(tag: string) {
    if (tags.value.includes(tag)) tags.value = tags.value.filter(value => value !== tag)
    else if (tags.value.length < maxTags.value) tags.value.push(tag)
}
function addTag() {
    const value = customTag.value.trim()
    if (!value) return
    if (!tags.value.includes(value)) {
        if (tags.value.length >= maxTags.value) { toast.error('标签已达上限'); return }
        tags.value.push(value)
    }
    customTag.value = ''
}
function tagKey(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); addTag() }
}
async function upload(e: Event) {
    const input = e.target as HTMLInputElement
    const files = Array.from(input.files || [])
    if (images.value.length + files.length > maxImages.value) {
        input.value = ''
        toast.error(`最多上传 ${maxImages.value} 张图片`)
        return
    }
    uploading.value = true
    try {
        for (const file of files) images.value.push(await contentApi.upload(file))
    } catch (e) {
        toast.error((e as Error).message)
    } finally {
        uploading.value = false
        input.value = ''
    }
}
async function submit() {
    if (!requireSession() || !canSubmit.value) return
    busy.value = true
    error.value = ''
    try {
        const data = {
            kind: kind.value,
            contentVersion: props.initial?.contentVersion,
            courseId: props.initial?.courseId || (route.query.course ? String(route.query.course) : undefined),
            title: title.value,
            content: content.value,
            tags: tags.value,
            images: images.value,
            anonymous: anonymous.value,
            category: category.value,
            company: company.value,
            role: role.value,
            region: region.value,
            rating: rating.value || undefined
        }
        const payload = { ...data, requestKey: requestKey(data) }
        const id = props.initial ? await contentApi.update(props.initial.id, payload) : await contentApi.create(payload)
        if (props.initial) toast.success('修改已保存')
        await router.push((kind.value==='job'?'/jobs/':kind.value==='life'?'/life/':'/question/') + id)
    } catch (e) {
        const failure = e as Error & { code?: string; data?: string }
        if (failure.code === '3001' && failure.data) {
            await router.push('/moderation/' + failure.data)
            return
        }
        error.value = failure.message
        if (failure.code === '3000') pendingId.value = String(failure.data)
    } finally {
        busy.value = false
    }
}
async function submitAppeal() {
    if (!appeal.value.trim()) return
    const { api } = await import('@/utils/request')
    try {
        await api.post('/java/post/appeal/submit', { postId: pendingId.value, reason: appeal.value })
        toast.success('申诉已提交')
    } catch (e) {
        toast.error((e as Error).message)
    }
}
</script>
<template>
    <section class="composer" :data-line="line">
        <CreateTabs v-if="!initial" :kind="kind" />
        <HlCard :line="line" variant="tile" class="paper">
            <header>
                <HlButton size="sm" variant="ghost" @click="router.back()">← 返回</HlButton>
                <HlChip :line="line" variant="minibus">{{ kind === 'qa' ? '问答' : kind === 'job' ? '求职' : '生活' }}</HlChip>
                <h1 class="hl-display">{{ initial ? '编辑内容' : kind === 'qa' ? '发起提问' : kind === 'job' ? '发布求职帖' : '发布生活帖' }}</h1>
                <p v-if="initial">保存修改后，内容会暂时停止公开，审核通过后重新展示。已有互动会保留。</p>
                <p v-else-if="kind === 'qa'">好问题能帮助更多人，写得越清楚，回答越快</p>
            </header>
            <form class="fields" @submit.prevent="submit">
                <HlField v-if="kind === 'job'" label="帖子类型">
                    <div class="chips"><button v-for="[value, label] in jobTypes" :key="value" type="button"
                        :aria-pressed="category === value" @click="category = value"><HlChip line="job" :active="category === value" interactive>{{ label }}</HlChip></button></div>
                </HlField>
                <HlField :label="kind === 'qa' ? '问题标题' : '标题'" for-id="composer-title" required :counter="title.length + ' / ' + maxTitle">
                    <HlInput id="composer-title" v-model="title" v-input-rules="{ required: '' }" :maxlength="maxTitle"
                        :placeholder="kind === 'qa' ? '用一句话描述你的问题（建议以问号结尾）' : '一句话概括这篇帖子…'" />
                </HlField>
                <div v-if="kind === 'job'" class="pair">
                    <HlField label="公司名称" for-id="composer-company"><HlInput id="composer-company" v-model="company" :maxlength="100" placeholder="如：Goldman Sachs" /></HlField>
                    <HlField label="职位" for-id="composer-role"><HlInput id="composer-role" v-model="role" :maxlength="100" placeholder="如：暑期实习生" /></HlField>
                </div>
                <HlField :label="kind === 'qa' ? '补充说明（可选）' : '内容'" for-id="composer-body" :required="kind !== 'qa'" :counter="content.length + ' / 5000'">
                    <HlTextarea id="composer-body" v-model="content" :required="kind !== 'qa'" :rows="7" :maxlength="5000"
                        :placeholder="kind === 'qa' ? '可以补充问题的背景、已尝试过的方案、期望得到什么样的回答…' : '分享你的经历、心得或信息…'" />
                </HlField>
                <HlField :label="kind === 'qa' ? '附图' : '图片'" :required="kind === 'life'" :counter="images.length + ' / ' + maxImages"
                    :hint="kind === 'life' && !images.length ? '生活帖至少需要一张图片' : undefined">
                    <div class="uploads">
                        <div v-for="(url, index) in images" :key="url + index" class="preview">
                            <HlImage :src="url" :alt="'待发布图片 ' + (index + 1)" ratio="1" />
                            <HlButton size="sm" icon-only :aria-label="'移除图片 ' + (index + 1)" @click="images.splice(index, 1)"><HlIcon name="close" :size="16" /></HlButton>
                        </div>
                        <label v-if="images.length < maxImages" class="picker">
                            <HlIcon name="image" />{{ uploading ? '上传中…' : '添加图片' }}
                            <input type="file" class="hl-sr-only" accept="image/jpeg,image/png,image/gif" multiple :disabled="uploading" @change="upload" />
                        </label>
                    </div>
                </HlField>
                <HlField label="标签" :required="kind === 'qa'" :counter="tags.length + ' / ' + maxTags" for-id="composer-tag">
                    <div class="chips">
                        <button v-for="tag in tagChoices" :key="tag" type="button" :aria-pressed="tags.includes(tag)"
                            :disabled="!tags.includes(tag) && tags.length >= maxTags" @click="toggleTag(tag)">
                            <HlChip :line="line" :active="tags.includes(tag)" interactive>#{{ tag }}</HlChip>
                        </button>
                    </div>
                    <div class="tag-input"><HlInput id="composer-tag" v-model="customTag" placeholder="输入自定义标签" @keydown="tagKey" />
                        <HlButton :disabled="!customTag.trim()" @click="addTag">添加标签</HlButton></div>
                </HlField>
                <div v-if="kind === 'life'" class="pair">
                    <HlField label="地区" for-id="composer-region"><HlInput id="composer-region" v-model="region" :maxlength="64" placeholder="例如：坚尼地城" /></HlField>
                    <HlField label="评分（选填）"><HlStars :model-value="rating" interactive :size="22" @update:model-value="rating = $event === rating ? 0 : $event" /></HlField>
                </div>
                <HlCheckbox v-model="anonymous" label="匿名发布" />
                <p v-if="error" role="alert">{{ error }}</p>
                <footer>
                    <HlButton :disabled="busy" @click="router.back()">取消</HlButton>
                    <HlButton type="submit" variant="primary" :disabled="!canSubmit" :loading="busy">{{ initial ? '保存修改' : kind === 'qa' ? '发布提问' : '发布' }}</HlButton>
                </footer>
            </form>
            <HlCard v-if="pendingId" class="appeal">
                <p>内容已保存，正在等待审核，请勿重复发布。</p>
                <HlField label="申诉理由" for-id="composer-appeal"><HlTextarea id="composer-appeal" v-model="appeal" placeholder="说明申诉理由" /></HlField>
                <HlButton :disabled="!appeal.trim()" @click="submitAppeal">提交申诉</HlButton>
                <Payment pay-type="alipay" business-type="AD_POST_PUBLISH" :business-id="pendingId" button-text="支付发布费用" @success="router.push((kind === 'job' ? '/jobs/' : kind === 'life' ? '/life/' : '/question/') + pendingId)" />
                <RouterLink to="/profile/posts">查看我的帖子</RouterLink>
            </HlCard>
        </HlCard>
    </section>
</template>
<style scoped>
.composer { text-align: left; max-width: 760px; margin: 0 auto; }
.composer, .paper, .fields, .appeal { display: grid; min-width: 0; gap: var(--hl-space-5); }
.paper header h1 { font-size: 20px; margin: var(--hl-space-3) 0; }
.paper header p, .appeal p { margin: 0; color: var(--hl-ink-2); }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--hl-space-4); }
.chips { display: flex; flex-wrap: wrap; gap: var(--hl-space-2); }
.chips button { padding: 0; border: 0; max-width: 100%; background: none; cursor: pointer; }
.chips button:disabled { opacity: .55; }
.chips .hl-chip { white-space: normal; overflow-wrap: anywhere; }
.tag-input { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--hl-space-2); margin-top: var(--hl-space-2); }
.uploads { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 7rem), 1fr)); gap: var(--hl-space-2); }
.preview, .picker { position: relative; }
.preview button { position: absolute; top: var(--hl-space-1); right: var(--hl-space-1); }
.picker { display: grid; align-content: center; justify-items: center; gap: var(--hl-space-1); min-height: 6rem; border: 1px dashed var(--hl-control-border); border-radius: var(--hl-radius-md); background: var(--hl-surface-sunken); color: var(--hl-ink-2); cursor: pointer; }
.picker:focus-within { box-shadow: var(--hl-focus-ring); }
.fields [role="alert"] { color: var(--hl-danger-text); }
.fields footer { display: flex; justify-content: flex-end; gap: 10px; border-top: var(--hl-card-border); padding-top: 16px; }
.appeal { background: var(--hl-sun-soft); }
@media (max-width: 1023.98px) {
    .chips button, .fields .hl-checkbox, .fields :deep(.hl-stars__btn) { min-height: 44px; min-width: 44px; }
    .preview button { min-width: 44px; }
}
@media (max-width: 639px) { .pair { grid-template-columns: minmax(0, 1fr); } }
</style>
