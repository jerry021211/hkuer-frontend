<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { contentApi, plainText, type HomeInfo } from '../api'
import { api } from '@/utils/request'
import { requireSession } from '../session'
import { HlButton, HlCard, HlChip, HlIcon, HlSkeleton, HlState } from '@/design'
const route=useRoute(),router=useRouter(),info=ref<HomeInfo>(),error=ref(''),loading=ref(true),busy=ref(false)
const feedback=ref({count:0,helpful:false}),guide= computed(()=>route.path==='/app-guide')
const announcement=computed(()=>info.value?.announcements.find(a=>a.id===String(route.params.id)))
const features=[
    ['问答广场','从课程备考到校园日常，在这里提出问题、分享经验。支持匿名提问、标签搜索和关注问题，有新回答时可以收到通知。'],
    ['课程库','查看课程信息与同学评价，了解难度、工作量、教学和考试安排；分享学习资料，参与课程小组，与同学一起学习。'],
    ['求职专区','集中查看经验分享、工作机会、内推、岗位信息、简历互评和行业动态，让实习和求职的信息更容易找到。'],
    ['生活社区','记录校园生活、周末活动和探店体验，按地区与标签发现感兴趣的内容，分享图片与评分。'],
    ['个人主页','展示个人介绍、技能与社交链接，通过港大邮箱认证获得徽章。公开主页汇集提问、回答和课程评价。'],
    ['移动优先','在手机浏览器中切换版块、浏览内容和参与讨论，也可以将网站添加到主屏幕，随时打开。']
]
const steps=[['打开网站','使用 Safari 浏览器打开本站。'],['点击分享按钮','点击 Safari 工具栏中间的分享图标。'],['添加到主屏幕','向下滑动菜单，选择「添加到主屏幕」。'],['确认添加','确认网站名称，点击右上角「添加」。']]
async function load(){loading.value=true;error.value='';try{if(guide.value)feedback.value=await api.get('/java/mesh/public/pages/app-guide/feedback');else if(route.path.startsWith('/announcements'))info.value=await contentApi.home()}catch(e){error.value=(e as Error).message}finally{loading.value=false}}
async function helpful(){if(!requireSession()||busy.value)return;busy.value=true;try{feedback.value=await api.post('/java/mesh/pages/app-guide/feedback',{enabled:!feedback.value.helpful})}catch(e){error.value=(e as Error).message}finally{busy.value=false}}
function back(){if(route.params.id)router.push('/announcements');else router.push('/home')}
onMounted(load)
</script>

<template>
    <section class="info">
        <HlButton class="back" variant="ghost" @click="back"><HlIcon name="arrow" />返回{{ route.params.id?'公告栏':'首页' }}</HlButton>
        <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="load" />
        <template v-if="route.path.startsWith('/announcements')">
            <h1 v-if="!route.params.id" class="hl-display">公告栏</h1>
            <HlSkeleton v-if="loading" />
            <template v-else-if="route.params.id">
                <HlCard v-if="announcement" variant="tile" class="panel">
                    <HlChip line="qa" variant="minibus">{{ announcement.category || '社区公告' }}</HlChip>
                    <h1 class="hl-display">{{ announcement.title }}</h1>
                    <time class="hl-mono">{{ announcement.createdAt.slice(0,10) }}</time>
                    <p class="article-body">{{ plainText(announcement.content) }}</p>
                    <RouterLink to="/about">了解更多 →</RouterLink>
                </HlCard>
                <HlState v-else-if="!error" title="公告不存在或已下线" />
            </template>
            <div v-else-if="info?.announcements.length" class="list">
                <RouterLink v-for="a in info?.announcements" :key="a.id" :to="'/announcements/'+a.id">
                    <HlCard interactive class="panel"><HlChip v-if="a.pinned" variant="sun"><HlIcon name="pin" />置顶</HlChip>
                        <h2>{{ a.title }}</h2><p class="excerpt">{{ plainText(a.content) }}</p><time class="hl-mono">{{ a.createdAt.slice(0,10) }}</time>
                    </HlCard>
                </RouterLink>
            </div>
            <HlState v-else-if="!error" title="暂无公告" />
        </template>
        <template v-else-if="guide">
            <header><h1 class="hl-display">移动版体验升级指南</h1><p>跟着指引，将 HKUloop 添加到主屏幕。</p></header>
            <div class="grid"><HlCard v-for="(step,i) in steps" :key="step[0]" class="panel">
                <h2>{{ i + 1 }}. {{ step[0] }}</h2><p>{{ step[1] }}</p>
                <img :src="'/guide/step'+(i+1)+'.png'" :alt="step[0]" loading="lazy" />
            </HlCard></div>
            <HlCard class="panel"><h2>遇到问题？</h2>
                <details open><summary>主屏幕打开后无法输入？</summary><p>先关闭页面并重新打开。如系统键盘仍未响应，可以尝试重新启动手机。</p></details>
                <details open><summary>想回到普通浏览器模式？</summary><p>直接在 Safari 打开本站即可，使用同一个账号登录。</p></details>
            </HlCard>
            <div class="actions"><HlButton @click="router.push('/home')">返回首页</HlButton><HlButton :variant="feedback.helpful?'sun':'secondary'" :aria-pressed="feedback.helpful" :loading="busy" @click="helpful"><HlIcon name="heart" />{{ feedback.helpful?'已标记有用':'有用' }} {{ feedback.count }}</HlButton></div>
        </template>
        <template v-else>
            <header><h1 class="hl-display">关于 HKUloop</h1><p>连接港大同学的校园社区（hkuloop.com），浏览器打开即用。</p></header>
            <HlCard class="panel"><p>选课、学习、求职与生活，校园里每天都有值得交流的问题。</p><p>课程评价不易查找，实习经验分散在群聊，想组队或寻找生活建议时也常常无从下手。我们希望把同学们分享的知识和经验集中起来，让有用的信息被更多人找到。</p><strong>让每一次分享，都能帮助到需要它的人。</strong></HlCard>
            <div class="grid"><HlCard v-for="feature in features" :key="feature[0]" class="panel"><h2>{{ feature[0] }}</h2><p>{{ feature[1] }}</p></HlCard></div>
            <HlCard class="panel"><h2>为什么不用微信群？</h2><p>群聊适合即时交流，社区则让内容长期保留。通过搜索、标签和收藏，过去的回答与经验也能持续帮助后来的人。</p></HlCard>
            <HlCard class="panel"><h2>HKUloop 社区声明</h2><p>HKUloop（hkuloop.com）是由港大同学自主建设和维护的非官方校园社区，与香港大学（The University of Hong Kong）无官方隶属关系（Unofficial HKU Student Community）。</p><p>欢迎提出建议，也欢迎用你的经验帮助其他同学。</p><HlButton variant="primary" @click="router.push('/home')">开始使用 HKUloop →</HlButton></HlCard>
        </template>
    </section>
</template>
<style scoped>
.info,.grid { display:grid; min-width:0; gap:var(--hl-space-4); }
.info { max-width:780px; text-align:left; grid-template-columns:minmax(0,1fr); margin:auto; overflow-wrap:anywhere; }
.grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
.panel { min-width:0; padding:var(--hl-space-5); }
.panel img { width:auto; max-width:100%; max-height:420px; display:block; margin:auto; border-radius:var(--hl-radius-md); }
h1,h2 { margin:var(--hl-space-1) 0; }
h1 { font-size:20px; }
h2, strong { font-size:16px; font-weight:600; }
p { color:var(--hl-ink-2); font-size:14px; }
header p { margin:0; }
p { margin:var(--hl-space-2) 0; }
.back { justify-self:start; }
.list { overflow: hidden; border: var(--hl-card-border); border-radius: var(--hl-radius-card); background: var(--hl-surface); }
.list > a { display: block; }
.list > a + a { border-top: var(--hl-card-border); }
.list .hl-card { border: 0; border-radius: 0; }
.list a:hover h2 { color: var(--hl-accent-text); }
time { color:var(--hl-ink-3); font-size:var(--hl-text-xs); }
.excerpt { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.article-body { font-size:16px; line-height:1.75; color:var(--hl-ink); white-space:pre-wrap; margin:var(--hl-space-5) 0; }
details { padding:var(--hl-space-3) 0; border-bottom:var(--hl-card-border); }
summary { cursor:pointer; font-weight:500; }
.actions { display:flex; gap:var(--hl-space-2); justify-content:space-between; }
@media(max-width:680px) { .grid { grid-template-columns:minmax(0,1fr); } }
</style>
