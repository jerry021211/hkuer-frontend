<script setup lang="ts">
import { computed, ref, reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HlButton, HlCard, HlCheckbox, HlChip, HlField, HlIcon, HlImage, HlInput, HlSegmented, HlSelect, HlTextarea, toast, useBreakpoint } from '@/design'
import Compressor from 'compressorjs'
import { api } from '@/utils/request'
import { contentApi, type MeshPost } from '../api'
import { meshUser, requireSession } from '../session'
import CreateTabs from '../components/CreateTabs.vue'
import ListingCard from '../components/ListingCard.vue'
import { vInputRules } from '../components/AuthDialog.vue'
import { regions } from '../regions'
import { submissionKey } from '../moderation'
const requestKey = submissionKey()
const props=defineProps<{initial?:MeshPost}>()
type BatchItem={url:string;title:string;price:number|null;negotiable:boolean;content:string;brand:string;tradeLocation:string;tags:string[];key:string;signature:string;state:'draft'|'saving'|'saved'|'pending'|'failed'|'uncertain';error:string;id?:string}
function newItem(url:string):BatchItem{return {url,title:'',price:null,negotiable:false,content:'',brand:'',tradeLocation:'',tags:[],key:'',signature:'',state:'draft',error:''}}
const route = useRoute(),
    router = useRouter(),
    market = computed(() => (props.initial?.kind || route.params.kind) === 'market'),
    busy = ref(false),
    uploading = ref(false),
    error = ref(''),
    items = ref<BatchItem[]>([])
const form = reactive({
    kind: market.value ? 'market' : 'rental',
    rentalType: ['listing','roommate','wanted'].includes(String(route.query.type))?String(route.query.type):'listing',
    title: '',
    content: '',
    images: [] as string[],
    tags: [] as string[],
    region: '',
    price: null as number | null,
    negotiable: false,
    tradeLocation: '',
    brand: '',
    conditionLabel: '',
    rent: null as number | null,
    budgetMin: null as number | null,
    budgetMax: null as number | null,
    approximate: false,
    roomTypes: [] as string[],
    leaseTerm: '',
    moveIn: '',
    gender: '',
    habits: [] as string[]
})
if(props.initial){
    for(const key of Object.keys(form) as (keyof typeof form)[]){
        const value=props.initial[key as keyof MeshPost]
        if(value!==undefined&&value!==null)Object.assign(form,{[key]:Array.isArray(value)?[...value]:value})
    }
    form.moveIn=form.moveIn.slice(0,10)
}
const savedCount=computed(()=>items.value.filter(i=>['saved','pending'].includes(i.state)).length)
const pendingCount=computed(()=>items.value.filter(i=>i.state==='pending').length)
const habitOptions = ['不吸烟', '作息规律', '爱干净', '安静', '不常带人回家', '接受宠物', '学生优先']
const { isMobile } = useBreakpoint()
const activeIndex = ref(0)
const batch = computed(() => market.value && !props.initial)
const mode = computed(() => market.value ? 'market' : 'rental')
const marketEntries = computed(() => props.initial
    ? [{ data: form, item: undefined, key: 'edit' }]
    : items.value.map(item => ({ data: item, item, key: item.url })))
const currentItem = computed(() => items.value[Math.min(activeIndex.value, items.value.length - 1)])
const preview = computed<Partial<MeshPost>>(() => {
    const author = { authorName: props.initial?.authorName || meshUser.value?.nickname, authorAvatar: props.initial?.authorAvatar || meshUser.value?.avatar }
    if (batch.value) {
        const item = currentItem.value
        return { ...author, title: item?.title, images: item ? [item.url] : [], price: item?.price ?? undefined,
            negotiable: item?.negotiable, tradeLocation: item?.tradeLocation, brand: item?.brand }
    }
    return { ...props.initial, ...form, ...author, rent: form.rent ?? undefined, price: form.price ?? undefined,
        budgetMin: form.budgetMin ?? undefined, budgetMax: form.budgetMax ?? undefined }
})
const rentalTypes = [{ value: 'listing', label: '发布房源' }, { value: 'roommate', label: '找室友' }, { value: 'wanted', label: '找房源' }]
const roomOptions = ['单间', '主卧', '次卧', '客厅', '整套', '多间']
const marketTags = ['家具', '电器', '厨具', '数码', '免费', '书桌', '椅子', '床垫', '宜家']
const regionOptions = regions.map(value => ({ value, label: value }))
const leaseOptions = ['短期', '长期', '可议'].map(value => ({ value, label: value }))
const genderOptions = [{ value: 'female', label: '女生' }, { value: 'male', label: '男生' }]
const tagDrafts = reactive<Record<string, string>>({})
function toggle(values: string[], value: string) {
    const index = values.indexOf(value)
    if (index < 0) values.push(value)
    else values.splice(index, 1)
}
function addTag(key: string, values: string[]) {
    const tag = tagDrafts[key]?.trim()
    if (!tag) return
    if (!values.includes(tag)) values.push(tag)
    tagDrafts[key] = ''
}
function tagKey(event: KeyboardEvent, key: string, values: string[]) {
    if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); addTag(key, values) }
}
function numberValue(value: string) { return value === '' ? null : Number(value) }
function locked(item?: BatchItem) { return busy.value || !!item && ['saved', 'pending', 'uncertain'].includes(item.state) }
function removeItem(index: number) {
    const item = items.value[index]
    if (!item || locked(item)) return
    delete tagDrafts[item.url]
    items.value.splice(index, 1)
    if (index < activeIndex.value) activeIndex.value--
    activeIndex.value = Math.max(0, Math.min(activeIndex.value, items.value.length - 1))
}
async function upload(e: Event) {
    const input = e.target as HTMLInputElement,
        files = Array.from(input.files || []),
        limit = market.value ? (props.initial?9:20) : 3
    if (files.length + (market.value&&!props.initial ? items.value.length : form.images.length) > limit) {
        input.value = ''
        toast.error(`最多 ${limit} 张图片`)
        return
    }
    uploading.value = true
    try {
        for (const file of files) {
            let uploadFile = file
            if (market.value) {
                let compressed: File | Blob = file
                for (const width of [1400, 1100, 850, 650, 450]) {
                    compressed = await new Promise<File | Blob>(
                        (resolve, reject) =>
                            new Compressor(file, {
                                quality: 0.65,
                                maxWidth: width,
                                maxHeight: width,
                                mimeType: 'image/jpeg',
                                convertSize: 0,
                                success: resolve,
                                error: reject
                            })
                    )
                    if (compressed.size <= 200 * 1024) break
                }
                if (compressed.size > 200 * 1024) throw new Error('图片压缩后仍超过 200KB，请选择较小的图片')
                uploadFile = new File([compressed], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' })
            }
            const url = await contentApi.upload(uploadFile)
            if (market.value&&!props.initial) items.value.push(newItem(url))
            else form.images.push(url)
        }
    } catch (e) {
        toast.error((e as Error).message)
    } finally {
        uploading.value = false
        input.value = ''
    }
}
async function submit() {
    if (!requireSession() || busy.value) return
    busy.value = true
    error.value = ''
    try {
        if(props.initial){
            const data={...form,moveIn:form.moveIn||null,contentVersion:props.initial.contentVersion}
            await contentApi.update(props.initial.id,{...data,requestKey:requestKey(data)})
            toast.success('修改已保存')
            await router.push({path:market.value?'/marketplace':'/rental',query:{id:props.initial.id}})
            return
        }
        if (market.value) {
            for(const item of items.value){
                if(['saved','pending'].includes(item.state))continue
                const payload=[{kind:'market',title:item.title,images:[item.url],price:item.price,negotiable:item.negotiable,content:item.content,brand:item.brand,tradeLocation:item.tradeLocation,tags:item.tags}]
                const signature=JSON.stringify(payload)
                if(signature!==item.signature){item.key=crypto.randomUUID();item.signature=signature}
                item.state='saving';item.error=''
                try{
                    const results=await api.post<{code:string;data:string}[]>('/java/mesh/market/batch',payload,{headers:{'Idempotency-Key':item.key}})
                    const result=results[0]
                    if(!result||!['200','3000','3001'].includes(result.code))throw new Error('发布结果未确认，请重试')
                    item.id=result.data;item.state=result.code!=='200'?'pending':'saved'
                }catch(e){
                    const failure=e as Error&{code?:string}
                    item.state=['400','403','404','409'].includes(failure.code||'')?'failed':'uncertain'
                    item.error=failure.message
                    if(item.state==='uncertain')item.error+='。请重试确认结果，同一商品不会重复发布。'
                }
            }
            if(savedCount.value===items.value.length)toast.success('全部商品已保存')
            else error.value='部分商品尚未完成发布，请查看下方提示后重试。已保存的商品不会重复提交。'
            return
        } else {
            const data={ ...form, moveIn: form.moveIn || null }
            await contentApi.create({ ...data, requestKey: requestKey(data) })
        }
        router.push(market.value ? '/marketplace' : '/rental')
    } catch (e) {
        const failure = e as Error & { code?: string; data?: string }
        if (failure.code === '3001' && failure.data) { await router.push('/moderation/'+failure.data); return }
        error.value = failure.message
        if (failure.code === '3000') {
            toast.info('内容已保存，等待审核')
            router.push(market.value?'/profile/marketplace':'/profile/rental')
        }
    } finally {
        busy.value = false
    }
}
</script>
<template>
    <section class="compose" :data-line="mode">
        <CreateTabs v-if="!initial" :kind="mode" />
        <HlCard :line="mode" class="heading">
            <HlButton size="sm" @click="router.back()">← 返回</HlButton>
            <h1 class="hl-display">{{ initial ? (market ? '编辑商品' : '编辑租房信息') : market ? '发布二手' : '发布租房信息' }}</h1>
            <p v-if="initial">修改保存后会重新审核，审核期间内容暂不公开，已有互动会保留。</p>
            <p v-else-if="!market">发布房源或找室友需求，系统自动帮你匹配</p>
        </HlCard>
        <form class="layout" @submit.prevent="submit">
            <div class="fields">
                <HlCard v-if="!market" :line="mode" variant="tile">
                    <HlSegmented v-model="form.rentalType" :options="rentalTypes" aria-label="发布类型" />
                </HlCard>
                <HlCard v-if="market || form.rentalType === 'listing'" class="field-card" :line="mode" variant="tile">
                    <HlField :label="market ? '商品照片' : '房源照片'"
                        :counter="batch ? items.length + ' / 20' : form.images.length + (market ? ' / 9' : ' / 3')"
                        :hint="market ? '支持 JPG/PNG，单张自动压缩至 200KB 以内' : '最多上传 3 张房源照片'">
                        <p v-if="batch">每张照片对应一件商品。上传后逐件填写，可一次发布全部。</p>
                        <div class="uploads">
                            <template v-if="!batch"><div v-for="(url, index) in form.images" :key="url + index" class="thumb">
                                <HlImage :src="url" :alt="'照片 ' + (index + 1)" ratio="1" />
                                <HlButton size="sm" icon-only aria-label="移除照片" :disabled="busy" @click="form.images.splice(index, 1)"><HlIcon name="close" /></HlButton>
                            </div></template>
                            <label v-if="batch ? items.length < 20 : form.images.length < (market ? 9 : 3)" class="upload">
                                <HlIcon name="image" /><span>{{ uploading ? '上传中…' : '添加照片' }}</span>
                                <input type="file" class="hl-sr-only" accept="image/jpeg,image/png" multiple :disabled="uploading || busy" @change="upload" />
                            </label>
                        </div>
                    </HlField>
                </HlCard>
                <template v-if="market">
                    <HlCard v-for="(entry, index) in marketEntries" :key="entry.key" line="market" variant="tile" class="field-card"
                        @focusin="activeIndex = index" @click="activeIndex = index">
                        <div v-if="entry.item" class="item-head">
                            <HlImage :src="entry.item.url" :alt="'商品 ' + (index + 1)" ratio="1" />
                            <strong>商品 {{ index + 1 }}</strong>
                            <HlButton size="sm" :aria-pressed="currentItem === entry.item" @click="activeIndex = index">预览</HlButton>
                            <HlButton v-if="!locked(entry.item)" size="sm" variant="ghost" aria-label="移除商品" @click.stop="removeItem(index)">移除</HlButton>
                        </div>
                        <fieldset :disabled="locked(entry.item)">
                            <HlField label="商品名称" :for-id="'item-title-' + index" required>
                                <HlInput :id="'item-title-' + index" v-model="entry.data.title" v-input-rules="{ required: '' }" :maxlength="100" />
                            </HlField>
                            <HlField label="价格（HKD）" :for-id="'item-price-' + index" :required="!entry.data.negotiable">
                                <HlInput :id="'item-price-' + index" type="number" :model-value="entry.data.price"
                                    v-input-rules="{ min: '0', max: '99999999.99', step: '0.01', ...(entry.data.negotiable ? {} : { required: '' }) }"
                                    @update:model-value="entry.data.price = numberValue($event)" />
                            </HlField>
                            <HlCheckbox v-model="entry.data.negotiable" label="价格面议" />
                            <div class="pair">
                                <HlField label="交易地点" :for-id="'location-' + index"><HlInput :id="'location-' + index" v-model="entry.data.tradeLocation" :maxlength="100" placeholder="例如：港大地铁站" /></HlField>
                                <HlField label="品牌" :for-id="'brand-' + index"><HlInput :id="'brand-' + index" v-model="entry.data.brand" :maxlength="64" placeholder="选填" /></HlField>
                            </div>
                            <HlField label="补充说明" :for-id="'item-content-' + index"><HlTextarea :id="'item-content-' + index" v-model="entry.data.content" :rows="3" :maxlength="5000" placeholder="介绍物品的使用情况…" /></HlField>
                            <HlField label="标签" :for-id="'item-tag-' + index">
                                <div class="chips">
                                    <button v-for="tag in new Set([...marketTags, ...entry.data.tags])" :key="tag" type="button" :aria-pressed="entry.data.tags.includes(tag)" @click="toggle(entry.data.tags, tag)">
                                        <HlChip line="market" :active="entry.data.tags.includes(tag)" interactive>#{{ tag }}</HlChip>
                                    </button>
                                </div>
                                <div class="tag-entry"><HlInput :id="'item-tag-' + index" v-model="tagDrafts[entry.key]" placeholder="输入自定义标签" @keydown="tagKey($event, entry.key, entry.data.tags)" />
                                    <HlButton :disabled="!tagDrafts[entry.key]?.trim()" @click="addTag(entry.key, entry.data.tags)">添加标签</HlButton></div>
                            </HlField>
                        </fieldset>
                        <p v-if="entry.item?.error" role="alert">{{ entry.item.error }}</p>
                        <p v-if="entry.item?.state === 'saving'" role="status">正在发布…</p>
                        <p v-if="entry.item && ['saved', 'pending'].includes(entry.item.state)" role="status">
                            {{ entry.item.state === 'pending' ? '已保存，等待审核' : '已发布' }} · <RouterLink :to="'/moderation/' + entry.item.id">查看审核状态</RouterLink>
                        </p>
                    </HlCard>
                    <p v-if="savedCount" role="status">已保存 {{ savedCount }} / {{ items.length }} 件<span v-if="pendingCount">，其中 {{ pendingCount }} 件待审核</span>。<RouterLink to="/profile/marketplace">查看我的二手</RouterLink></p>
                </template>
                <HlCard v-else line="rental" variant="tile" class="field-card">
                    <HlField label="标题" for-id="rental-title" required :counter="form.title.length + ' / 100'">
                        <HlInput id="rental-title" v-model="form.title" v-input-rules="{ required: '' }" :maxlength="100" placeholder="如：坚尼地城近港大单间 月租8000" />
                    </HlField>
                    <HlField :label="form.rentalType === 'roommate' ? '个人简介' : form.rentalType === 'wanted' ? '需求描述' : '描述'"
                        for-id="rental-copy" required :counter="form.content.length + ' / 5000'">
                        <HlTextarea id="rental-copy" v-model="form.content" required :rows="6" :maxlength="5000" placeholder="描述房源情况、周边环境、合租室友信息等…" />
                    </HlField>
                    <HlField label="区域" for-id="region" :required="form.rentalType === 'listing'">
                        <HlSelect id="region" v-model="form.region" :options="regionOptions" placeholder="请选择区域" :required="form.rentalType === 'listing'" />
                    </HlField>
                    <template v-if="form.rentalType === 'listing'">
                        <HlField label="租金（HKD/月）" for-id="rent" :required="!form.negotiable">
                            <HlInput id="rent" type="number" :model-value="form.rent" @update:model-value="form.rent = numberValue($event)"
                                v-input-rules="{ min: '0', step: '0.01', ...(form.negotiable ? {} : { required: '' }) }" />
                        </HlField>
                        <div class="chips"><HlCheckbox v-model="form.negotiable" label="面议" /><HlCheckbox v-model="form.approximate" label="约数" /></div>
                    </template>
                    <div v-else class="pair">
                        <HlField label="最低预算" for-id="budget-min"><HlInput id="budget-min" :model-value="form.budgetMin" type="number"
                            v-input-rules="{ min: '0', step: '0.01' }" @update:model-value="form.budgetMin = numberValue($event)" /></HlField>
                        <HlField label="最高预算" for-id="budget-max"><HlInput id="budget-max" :model-value="form.budgetMax" type="number"
                            v-input-rules="{ min: '0', step: '0.01' }" @update:model-value="form.budgetMax = numberValue($event)" /></HlField>
                    </div>
                    <template v-if="form.rentalType !== 'wanted'">
                        <div class="pair">
                            <HlField label="入住日期" for-id="move-in"><HlInput id="move-in" v-model="form.moveIn" type="date" /></HlField>
                            <HlField label="租期" for-id="lease"><HlSelect id="lease" v-model="form.leaseTerm" :options="leaseOptions" placeholder="不限" /></HlField>
                        </div>
                        <HlField v-if="form.rentalType === 'listing'" label="房型"><div class="chips">
                            <button v-for="room in roomOptions" :key="room" type="button" :aria-pressed="form.roomTypes.includes(room)" @click="toggle(form.roomTypes, room)">
                                <HlChip line="rental" :active="form.roomTypes.includes(room)" interactive>{{ room }}</HlChip>
                            </button></div></HlField>
                        <HlField v-else label="室友性别偏好" for-id="gender"><HlSelect id="gender" v-model="form.gender" :options="genderOptions" placeholder="不限" /></HlField>
                        <HlField label="生活习惯"><div class="chips"><button v-for="habit in habitOptions" :key="habit" type="button"
                            :aria-pressed="form.habits.includes(habit)" @click="toggle(form.habits, habit)"><HlChip line="rental" :active="form.habits.includes(habit)" interactive>{{ habit }}</HlChip></button></div></HlField>
                    </template>
                </HlCard>
            </div>
            <details class="live-preview" :open="!isMobile">
                <summary>发布预览 <span v-if="batch && items.length" class="hl-mono">· {{ Math.min(activeIndex + 1, items.length) }} / {{ items.length }}</span></summary>
                <ListingCard :post="preview" :mode="mode" preview />
            </details>
            <div class="submit">
                <p v-if="error" role="alert">{{ error }}</p>
                <HlButton :disabled="busy" @click="router.back()">取消</HlButton>
                <HlButton v-if="!batch || items.length" type="submit" variant="primary" :loading="busy" :disabled="uploading || (batch && savedCount === items.length)">
                    {{ initial ? '保存修改' : market ? (savedCount === items.length ? '全部已保存' : items.some(item => ['failed','uncertain'].includes(item.state)) ? '重试未完成商品' : '一键发布全部') : '发布' }}
                </HlButton>
            </div>
        </form>
    </section>
</template>
<style scoped>
.compose, .layout, .fields, .field-card, .submit, fieldset { display: grid; min-width: 0; gap: var(--hl-space-4); align-content: start; }
.compose { max-width: 760px; margin: auto; text-align: left; grid-template-columns: minmax(0, 1fr); overflow-wrap: anywhere; }
.heading h1 { font-size: 20px; margin: var(--hl-space-3) 0 0; }
.heading p, .field-card p, .submit p { font-size: 14px; color: var(--hl-ink-2); margin: var(--hl-space-2) 0 0; }
fieldset { border: 0; padding: 0; margin: 0; }
fieldset:disabled { opacity: .75; }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--hl-space-3); }
.uploads { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 6rem), 1fr)); gap: var(--hl-space-2); }
.thumb, .upload { position: relative; }
.thumb button { position: absolute; inset: var(--hl-space-1) var(--hl-space-1) auto auto; }
.upload { display: grid; justify-items: center; align-content: center; min-height: 6rem; gap: var(--hl-space-1); padding: var(--hl-space-2); background: var(--hl-surface-sunken); color: var(--hl-ink-2); border: 1px dashed var(--hl-control-border); border-radius: var(--hl-radius-md); cursor: pointer; }
.upload:focus-within { box-shadow: var(--hl-focus-ring); }
.item-head, .chips { display: flex; flex-wrap: wrap; gap: var(--hl-space-2); align-items: center; }
.item-head .hl-image { width: var(--hl-dock-height); }
.chips button { padding: 0; border: 0; background: none; cursor: pointer; max-width: 100%; }
.chips .hl-chip { white-space: normal; }
.tag-entry { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--hl-space-2); }
.live-preview { min-width: 0; align-self: start; }
.live-preview summary { font-weight: 500; padding-block: var(--hl-space-3); cursor: pointer; min-height: 44px; }
.compose [role="alert"] { color: var(--hl-danger-text); }
.live-preview .product { max-width: 300px; height: auto; }
.submit { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; border-top: var(--hl-card-border); padding-top: 16px; }
.submit p { width: 100%; }
@media (max-width: 1023.98px) {
    .chips button, .field-card .hl-checkbox { min-height: 44px; }
    .thumb button { min-width: 44px; }
}
@media (max-width: 639px) { .pair { grid-template-columns: minmax(0, 1fr); } }
</style>
