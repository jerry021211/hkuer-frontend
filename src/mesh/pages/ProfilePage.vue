<script setup lang="ts">
import { computed, ref, watch, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HlAvatar, HlButton, HlCard, HlChip, HlCounter, HlField, HlIcon, HlInput, HlSegmented, HlSelect, HlSheet, HlSkeleton, HlState, HlTextarea, toast } from '@/design'
import { social, type Profile } from '../social-api'
import { meshUser, authDialog, loadSession, endSession } from '../session'
import { dateText, type MeshPost } from '../api'
import { uploadAvatar } from '@/api/user'
import { api } from '@/utils/request'
import ContentManagement from '../components/ContentManagement.vue'
const nicknameEditing=ref(false), nicknameDraft=ref(''), nicknameBusy=ref(false), badgeHelp=ref(false), skillDraft=ref('')
const skillSuggestions=['Python','Java','JavaScript','TypeScript','C++','Go','Rust','React','Vue','Node.js','Flutter','Swift','Machine Learning','Deep Learning','Data Analysis','NLP','UI/UX','Figma','Graphic Design','Finance','Blockchain','Cybersecurity','Cloud']
function addSkill(skill:string){const value=skill.trim();if(!profile.value||!value)return;if(profile.value.skills.includes(value)){skillDraft.value='';return}if(profile.value.skills.length>=10){toast.info('最多添加 10 个技能');return}if(value.length>30){toast.info('每个技能最多 30 字');return}profile.value.skills.push(value);skillDraft.value=''}
async function saveNickname(){if(!profile.value||nicknameBusy.value||!nicknameDraft.value.trim())return;nicknameBusy.value=true;try{const latest=await social.profile(profile.value.userId);await social.updateProfile({...latest,nickname:nicknameDraft.value.trim()});profile.value.nickname=nicknameDraft.value.trim();await loadSession();nicknameEditing.value=false;toast.success('昵称已保存')}catch(e){toast.error((e as Error).message)}finally{nicknameBusy.value=false}}
const route = useRoute(),
    router = useRouter(),
    profile = ref<Profile>(),
    error = ref(''),
    saving = ref(false),
    section = computed(() => ({followed:'watched',marketplace:'market',favorites:'bookmarks'}[String(route.params.section)] || String(route.params.section || 'info'))),
    publicPage = computed(() => route.path.startsWith('/u/'))
const publicTab = ref('public')
const contentFilter = ref(section.value==='posts'?'qa':section.value==='market'?'selling':section.value==='rental'?'listing':'')

const rows = ref<Pick<MeshPost, 'id' | 'title' | 'kind' | 'createdAt' | 'status'>[]>([])
const contentPage = ref(1), contentTotal = ref(0), contentLoading = ref(false)
let contentSequence = 0
let moderationTimer: ReturnType<typeof setTimeout> | undefined
function resumeModeration() { if (!document.hidden && rows.value.some(p => p.status === 4)) void loadContent() }
document.addEventListener('visibilitychange', resumeModeration)
onUnmounted(() => { clearTimeout(moderationTimer); ++contentSequence; document.removeEventListener('visibilitychange', resumeModeration) })
async function loadContent() {
    clearTimeout(moderationTimer)
    const id = publicPage.value ? String(route.params.id) : meshUser.value?.userId
    const sequence = ++contentSequence
    contentLoading.value = false
    if (section.value==='rental' && contentFilter.value==='habits') { rows.value=[]; contentTotal.value=0; return }
    if (!id || (!publicPage.value && ['info', 'groups'].includes(section.value))) return
    contentLoading.value = true
    try {
        const result = await social.profileContent(id, publicPage.value ? publicTab.value : section.value, contentFilter.value, contentPage.value)
        if (sequence === contentSequence) {
            rows.value = result.records; contentTotal.value = result.total
            if (!publicPage.value && !document.hidden && rows.value.some(p => p.status === 4)) moderationTimer = setTimeout(loadContent, 5000)
        }
    } catch (e) {
        if (sequence === contentSequence) error.value = (e as Error).message
    } finally {
        if (sequence === contentSequence) contentLoading.value = false
    }
}
watch(() => [contentFilter.value, publicTab.value, meshUser.value?.userId], () => {
    if (contentPage.value !== 1) contentPage.value = 1
    else loadContent()
}, { immediate: true })
watch(contentPage, loadContent)
const hkuEmail = ref(''),
    hkuCode = ref(''),
    codeSent = ref(false)
const verificationBusy=ref(false), codeCountdown=ref(0)
let codeTimer:ReturnType<typeof setInterval>|undefined
onUnmounted(()=>clearInterval(codeTimer))
const validHkuEmail=computed(()=>/^[^\s@]+@(connect\.)?hku\.hk$/i.test(hkuEmail.value.trim()))
const menu = [
    ['info', '我的资料'],
    ['posts', '我的帖子'],
    ['answers', '我的回答'],
    ['watched', '我蹲的问题'],
    ['market', '我的二手'],
    ['rental', '我的租房'],
    ['market-favorites', '二手收藏'],
    ['bookmarks', '我的收藏']
] as const
let profileSequence = 0
async function load() {
    const request = ++profileSequence
    const id = publicPage.value ? String(route.params.id) : meshUser.value?.userId
    if (!id) return
    try {
        const result = await social.profile(id)
        if (request !== profileSequence) return
        profile.value = result
        if(profile.value.own){profile.value.smoking ||= '不吸烟';profile.value.sleepSchedule ||= '早睡早起';profile.value.cleanliness ||= '比较爱干净';profile.value.occupation ||= '学生'}
        error.value = ''
    } catch (e) {
        error.value = (e as Error).message
    }
}
watch(() => [route.path, meshUser.value?.userId], () => {
    profile.value = undefined
    rows.value = []
    error.value = ''
    void load()
}, { immediate: true })
async function save() {
    if (!profile.value?.own || !profile.value.nickname.trim()) return
    saving.value = true
    try {
        await social.updateProfile(profile.value)
        await loadSession()
        toast.success('资料已保存')
    } catch (e) {
        toast.error((e as Error).message)
    } finally {
        saving.value = false
    }
}
async function upload(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file || !profile.value) return
    try {
        profile.value.avatar = await uploadAvatar(file, file.name)
    } catch (e) {
        toast.error((e as Error).message)
    }
}
async function chat() {
    if (!meshUser.value) {
        authDialog.value = 'login'
        return
    }
    if (profile.value) {
        try {
            router.push('/chat/' + (await social.start(profile.value.userId)))
        } catch (e) {
            toast.error((e as Error).message)
        }
    }
}
function link(kind: string, id: string) {
    if(kind==='job'||kind==='life')return '/'+(kind==='job'?'jobs':'life')+'/'+id
    return kind === 'course'
        ? '/courses/' + id
        : kind === 'market'
          ? { path: '/marketplace', query: { id } }
          : kind === 'rental'
            ? { path: '/rental', query: { id } }
            : '/question/' + id
}
async function sendHku() {
    if(verificationBusy.value||codeCountdown.value||!validHkuEmail.value)return
    verificationBusy.value=true
    try {
        await api.post('/java/mesh/verification/send', { email: hkuEmail.value })
        codeSent.value = true
        codeCountdown.value=60;clearInterval(codeTimer);codeTimer=setInterval(()=>{if(--codeCountdown.value<=0)clearInterval(codeTimer)},1000)
        toast.success('验证码已发送')
    } catch (e) {
        toast.error((e as Error).message)
    } finally {verificationBusy.value=false}
}
async function verifyHku() {
    if(verificationBusy.value)return
    verificationBusy.value=true
    try {
        await api.post('/java/mesh/verification/confirm', { email: hkuEmail.value, code: hkuCode.value })
        await load()
        toast.success('认证成功')
    } catch (e) {
        toast.error((e as Error).message)
    } finally {verificationBusy.value=false}
}
async function wear(code: string) {
    try {
        await social.wear(profile.value?.activeBadge === code ? '' : code)
        await load()
    } catch (e) {
        toast.error((e as Error).message)
    }
}
const stats = computed(() => [
    { label:'提问', value:profile.value?.postCounts?.qa },
    { label:'回答', value:profile.value?.stats?.answers },
    { label:'评价', value:profile.value?.stats?.reviews },
    { label:'获赞', value:profile.value?.stats?.likes },
    { label:'被采纳', value:profile.value?.stats?.accepted }
])
const habitFields = [
    { key:'smoking', label:'吸烟', choices:['不吸烟','偶尔','经常吸烟'] },
    { key:'sleepSchedule', label:'作息时间', choices:['早睡早起','晚睡晚起','不规律'] },
    { key:'cleanliness', label:'清洁习惯', choices:['非常爱干净','比较爱干净','卫生习惯随意'] },
    { key:'occupation', label:'职业', choices:['学生','工作','两者都有'] }
] as const
const socialFields = [
    {key:'github', label:'GitHub'}, {key:'linkedin', label:'LinkedIn'}, {key:'website', label:'个人网站'}
] as const
const filters: Record<string, Record<string,string>> = {
    posts:{qa:'问答帖', job:'求职帖', life:'生活帖'},
    market:{selling:'在售', reserved:'已预定', sold:'已售出'},
    rental:{listing:'我的房源', roommate:'我的找室友', habits:'生活习惯'},
    bookmarks:{'':'全部', course:'课程', qa:'问答', job:'求职帖子', life:'生活帖子'}
}
const filterOptions = computed(() => Object.entries(filters[section.value] || {}).map(([value,label]) => ({
    value, label, badge:section.value==='posts' ? profile.value?.postCounts?.[value] || 0 : undefined
})))
const publicTabs = computed(() => [
    {value:'public',label:'帖子',badge:profile.value?.stats?.posts || 0},
    {value:'answers',label:'回答',badge:profile.value?.stats?.answers || 0},
    {value:'reviews',label:'评价',badge:profile.value?.stats?.reviews || 0}
])
const pageCount = computed(() => Math.max(1, Math.ceil(contentTotal.value / 20)))
</script>

<template>
    <section class="profile">
        <HlButton v-if="publicPage" class="back" variant="ghost" @click="router.back()"><HlIcon name="arrow" />返回</HlButton>
        <HlState v-if="!publicPage && !meshUser" kind="gated" title="登录后查看个人中心" action-label="登录" @action="authDialog='login'" />
        <HlState v-else-if="error" kind="error" :description="error" action-label="重试" @action="load();loadContent()" />
        <HlSkeleton v-else-if="!profile" />
        <template v-else>
            <HlCard variant="tile" class="passport" :class="{ verified: profile.verifiedHku }">
                <div class="mast"><HlIcon name="tram" /> HKUer Transit Passport
                    <HlButton variant="ghost" size="sm" @click="badgeHelp=true">徽章说明</HlButton>
                </div>
                <div class="identity">
                    <HlAvatar :src="profile.avatar" :name="profile.nickname" :verified="profile.verifiedHku" :size="72" />
                    <div class="name"><h1 class="hl-display">{{ profile.nickname }}</h1>
                        <small>加入于 <time class="hl-mono">{{ profile.createdAt?.slice(0,7).replace('-','.') }}</time></small>
                        <small v-if="profile.own">{{ profile.email }}</small>
                    </div>
                    <template v-if="publicPage">
                        <HlButton v-if="profile.own" @click="router.push('/profile/info')">编辑资料</HlButton>
                        <HlButton v-else variant="primary" @click="chat"><HlIcon name="chat" />私信</HlButton>
                    </template>
                </div>
                <div class="row"><HlChip v-if="profile.activeBadge" variant="sun">{{ profile.badges?.find(b=>b.code===profile?.activeBadge)?.name || profile.activeBadge }}</HlChip>
                    <HlChip v-if="profile.verifiedHku" line="qa" variant="soft"><HlIcon name="shield" /> HKU 认证</HlChip>
                </div>
                <p v-if="profile.bio">{{ profile.bio }}</p>
                <div class="stats"><div v-for="stat in stats" :key="stat.label"><HlCounter :value="stat.value || 0" /><small>{{ stat.label }}</small></div></div>
            </HlCard>
            <div class="layout" :class="{public: publicPage}">
                <nav v-if="!publicPage" class="sections" aria-label="个人中心">
                    <RouterLink v-for="[key,label] in menu" :key="key" :to="'/profile/'+key" :aria-current="section===key?'page':undefined">{{ label }}</RouterLink>
                    <RouterLink to="/notifications">消息通知</RouterLink><RouterLink to="/app-guide">添加到主屏幕</RouterLink>
                    <RouterLink :to="'/u/'+profile.userId">公开主页 ↗</RouterLink><RouterLink v-if="meshUser?.usertype===1" to="/admin">管理后台</RouterLink>
                    <HlButton variant="ghost" @click="endSession">退出登录</HlButton>
                </nav>
                <div class="body">
                    <template v-if="!publicPage && profile.own && section==='info'">
                        <HlCard class="block">
                            <div class="between"><h2>我的资料</h2>
                                <HlButton size="sm" @click="nicknameDraft=profile.nickname;nicknameEditing=!nicknameEditing">编辑昵称</HlButton>
                            </div>
                            <form v-if="nicknameEditing" class="row" @submit.prevent="saveNickname">
                                <HlField for-id="new-nickname" label="新昵称"><HlInput id="new-nickname" v-model="nicknameDraft" :maxlength="20" /></HlField>
                                <HlButton type="submit" :loading="nicknameBusy" :disabled="!nicknameDraft.trim()">保存昵称</HlButton>
                                <HlButton variant="ghost" @click="nicknameEditing=false">取消</HlButton>
                            </form>
                            <form class="stack" @submit.prevent="save">
                                <HlField for-id="avatar" label="更换头像"><input id="avatar" type="file" accept="image/jpeg,image/png" @change="upload" /></HlField>
                                <HlField for-id="nickname" label="昵称" required><HlInput id="nickname" v-model="profile.nickname" :maxlength="20" /></HlField>
                                <HlField for-id="bio" label="一句话介绍" :counter="(profile.bio?.length || 0)+'/100'"><HlTextarea id="bio" v-model="profile.bio" :maxlength="100" :rows="3" /></HlField>
                                <HlField for-id="skill" label="技能标签" :hint="'已选 '+profile.skills.length+' / 10'">
                                    <div class="row"><button v-for="skill in profile.skills" :key="skill" type="button" class="chip-button" :aria-label="'移除 '+skill" @click="profile.skills=profile.skills.filter(s=>s!==skill)"><HlChip active>{{ skill }} ×</HlChip></button></div>
                                    <div class="row suggestions"><button v-for="skill in skillSuggestions.filter(s=>!profile?.skills.includes(s))" :key="skill" type="button" class="chip-button" :disabled="profile.skills.length>=10" @click="addSkill(skill)"><HlChip variant="soft">+ {{ skill }}</HlChip></button></div>
                                    <div class="row"><HlInput id="skill" v-model="skillDraft" :maxlength="30" placeholder="自定义技能" @keydown.enter.prevent="addSkill(skillDraft)" />
                                        <HlButton :disabled="!skillDraft.trim() || profile.skills.length>=10" @click="addSkill(skillDraft)">添加</HlButton></div>
                                </HlField>
                                <HlField v-for="f in socialFields" :key="f.key" :for-id="f.key" :label="f.label"><HlInput :id="f.key" v-model="profile[f.key]" type="url" placeholder="https://" /></HlField>
                                <HlButton type="submit" variant="primary" :disabled="!profile.nickname.trim()" :loading="saving">保存资料</HlButton>
                            </form>
                        </HlCard>
                        <HlCard class="block"><h2>佩戴徽章</h2><div class="row">
                            <HlButton v-for="b in profile.badges" :key="b.code" :variant="profile.activeBadge===b.code?'sun':'secondary'" :aria-pressed="profile.activeBadge===b.code" :title="b.description" @click="wear(b.code)">
                                <img v-if="['GENESIS','PIONEER'].includes(b.code.toUpperCase())" :src="'/badges/'+b.code.toLowerCase()+'.svg'" alt="" />
                                {{ b.name }} {{ profile.activeBadge===b.code?'✓':'' }}
                            </HlButton><small v-if="!profile.badges?.length">暂未获得徽章</small></div>
                        </HlCard>
                        <HlCard class="block"><h2>港大身份认证</h2>
                            <HlChip v-if="profile.verifiedHku" line="qa" variant="soft">✓ 已完成 HKU 邮箱认证</HlChip>
                            <div v-else class="stack">
                                <HlField label="港大邮箱" for-id="hku-email"><HlInput id="hku-email" v-model="hkuEmail" type="email" :disabled="verificationBusy" placeholder="name@connect.hku.hk" /></HlField>
                                <HlButton :disabled="verificationBusy || codeCountdown>0 || !validHkuEmail" @click="sendHku">{{ codeCountdown>0?codeCountdown+'s 后重发':codeSent?'重新发送':'发送验证码' }}</HlButton>
                                <template v-if="codeSent"><HlField label="验证码" for-id="hku-code"><HlInput id="hku-code" v-model="hkuCode" :maxlength="6" autocomplete="one-time-code" /></HlField>
                                    <HlButton :disabled="verificationBusy || !/^\d{6}$/.test(hkuCode) || !validHkuEmail" @click="verifyHku">确认认证</HlButton></template>
                            </div>
                        </HlCard>
                    </template>
                    <HlCard v-else-if="!publicPage && section==='groups'" class="block"><h2>我的组队</h2>
                        <RouterLink v-for="g in profile.groups" :key="g.id" class="entry" :to="'/courses/'+g.courseId">{{ g.name }}</RouterLink>
                        <HlState v-if="!profile.groups?.length" title="还没有加入小组" />
                    </HlCard>
                    <HlCard v-else class="block">
                        <HlSegmented v-if="publicPage" v-model="publicTab" :options="publicTabs" aria-label="公开内容" />
                        <template v-else><h2>{{ menu.find(([key])=>key===section)?.[1] }}</h2>
                            <HlSegmented v-if="filterOptions.length" v-model="contentFilter" :options="filterOptions" />
                            <HlButton v-if="section==='answers'" @click="router.push('/home')">去回答问题</HlButton>
                        </template>
                        <form v-if="!publicPage && profile.own && section==='rental' && contentFilter==='habits'" class="stack" @submit.prevent="save">
                            <p>这些信息仅在发布房源或找室友时展示。</p>
                            <HlField v-for="f in habitFields" :key="f.key" :for-id="f.key" :label="f.label">
                                <HlSelect :id="f.key" v-model="profile[f.key]" :options="f.choices.map(value=>({value,label:value}))" />
                            </HlField>
                            <HlField for-id="habits-bio" label="自我介绍"><HlTextarea id="habits-bio" v-model="profile.bio" :maxlength="100" :rows="3" /></HlField>
                            <HlButton type="submit" variant="primary" :loading="saving">保存</HlButton>
                        </form>
                        <template v-else>
                            <HlSkeleton v-if="contentLoading" />
                            <article v-for="p in rows" :key="p.id+p.createdAt" class="entry">
                                <RouterLink :to="link(p.kind,p.id)"><strong>{{ p.title.replace(/<[^>]*>/g,'') }}</strong> <time>{{ dateText(p.createdAt) }}</time></RouterLink>
                                <ContentManagement v-if="!publicPage && profile.own && ['posts','market','rental'].includes(section)" :id="p.id" :status="p.status" @changed="loadContent();load()" />
                            </article>
                            <HlState v-if="!rows.length && !contentLoading" title="暂无记录" />
                            <HlButton v-if="!publicPage && section==='rental' && !rows.length" @click="router.push({path:'/create/rental',query:{type:contentFilter}})">{{ contentFilter==='listing'?'发布房源':'找室友' }}</HlButton>
                            <nav v-if="pageCount>1" class="row pager" aria-label="内容分页"><HlButton :disabled="contentPage<=1 || contentLoading" @click="contentPage--">上一页</HlButton>
                                <span class="hl-mono">{{ contentPage }} / {{ pageCount }}</span><HlButton :disabled="contentPage>=pageCount || contentLoading" @click="contentPage++">下一页</HlButton></nav>
                        </template>
                    </HlCard>
                </div>
            </div>
        </template>
        <HlSheet :open="badgeHelp" title="徽章说明" @close="badgeHelp=false"><div class="guide">
            <p><HlChip variant="sun">GENESIS</HlChip> 创世勋章 · 前 200 位注册用户专属。</p>
            <p><HlChip line="course" variant="soft">PIONEER</HlChip> 先驱勋章 · 第 201–1000 位注册用户专属。</p>
            <p><HlChip line="qa" variant="soft">HKUer</HlChip> 完成港大邮箱验证即可获得认证徽章。</p>
            <HlButton variant="primary" @click="badgeHelp=false">知道了</HlButton>
        </div></HlSheet>
    </section>
</template>

<style scoped>
.profile,.body,.stack { display:grid; gap:var(--hl-space-4); min-width:0; }
.profile { max-width:980px; margin:auto; }
.back,.stack>.hl-btn { justify-self:start; }
.passport,.block { min-width:0; padding:var(--hl-space-5); overflow-wrap:anywhere; }
.passport { position:relative; overflow:hidden; background:linear-gradient(112deg,var(--hl-qa-soft),var(--hl-surface) 68%,var(--hl-rental-soft)); }
.passport>* { position:relative; }
@media(prefers-reduced-motion:no-preference) {
    .passport.verified::before { content:''; position:absolute; inset:0; pointer-events:none; background:linear-gradient(115deg,transparent 36%,color-mix(in srgb,var(--hl-qa-fill) 18%,transparent) 46%,color-mix(in srgb,var(--hl-rental-fill) 16%,transparent) 52%,transparent 62%); background-size:300% 100%; animation:foil 8s ease-in-out infinite alternate; }
    @keyframes foil { from { background-position:100% 0; } to { background-position:0 0; } }
}
.mast,.identity,.between,.row { display:flex; flex-wrap:wrap; align-items:center; gap:var(--hl-space-2); }
.mast { font:700 var(--hl-text-sm) var(--hl-font-mono); border-bottom:var(--hl-sticker-border); padding-bottom:var(--hl-space-2); }
.mast button { margin-left:auto; }
.identity { gap:var(--hl-space-4); padding:var(--hl-space-4) 0; }
.name { flex:1; min-width:0; }
.name small { display:block; }
h1,h2 { margin:0; }
h2 { font-size:var(--hl-text-xl); }
.stats { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); margin-top:var(--hl-space-4); border-top:var(--hl-card-border); padding-top:var(--hl-space-3); }
.stats>div { display:grid; text-align:center; font-size:var(--hl-text-xl); }
.stats small,time,small { color:var(--hl-ink-3); font-size:var(--hl-text-sm); }
.layout { display:grid; grid-template-columns:180px minmax(0,1fr); align-items:start; gap:var(--hl-space-4); }
.layout.public { grid-template-columns:minmax(0,1fr); }
.sections { display:grid; gap:var(--hl-space-1); padding:var(--hl-space-2); border:var(--hl-sticker-border); border-radius:var(--hl-radius-md); background:var(--hl-surface); }
.sections a { padding:var(--hl-space-2) var(--hl-space-3); border-radius:var(--hl-radius-sm); font-weight:700; }
.sections a[aria-current=page] { background:var(--hl-qa-fill); color:var(--hl-qa-on-fill); }
.block { display:grid; gap:var(--hl-space-3); }
.between { justify-content:space-between; }
.suggestions { margin:var(--hl-space-2) 0; }
.chip-button { border:0; background:none; padding:0; cursor:pointer; }
.chip-button:disabled { opacity:.5; }
input[type=file] { max-width:100%; }
.row .hl-input-wrap { min-width:0; flex:1 1 140px; }
.row img { width:24px; height:24px; }
.entry { padding:var(--hl-space-3) 0; border-bottom:var(--hl-card-border); }
.entry time { display:block; }
.pager { justify-content:center; }
@media(max-width:767px) {
    .layout { grid-template-columns:minmax(0,1fr); }
    .sections { display:flex; align-items:center; overflow-x:auto; scrollbar-width:none; }
    .sections a { flex:none; white-space:nowrap; }
    .passport,.block { padding:var(--hl-space-3); }
}
</style>
