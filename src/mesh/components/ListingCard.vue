<script lang="ts">
import type { MeshPost } from '../api'
export function marketPrice(price?: number | null) {
    return price == null ? '面议' : price === 0 ? '免费' : 'HK$' + price.toLocaleString('en-HK')
}
export function rentalLabel(type?: string) {
    return type === 'roommate' ? '找室友' : type === 'wanted' ? '找房源' : '房源'
}
export function rentalPrice(p: Partial<MeshPost>) {
    if (p.rentalType === 'listing' || !p.rentalType)
        return p.rent == null || p.negotiable ? '租金面议' : (p.approximate ? '约 ' : '') + 'HK$' + p.rent.toLocaleString('en-HK') + '/月'
    const min = p.budgetMin?.toLocaleString('en-HK'), max = p.budgetMax?.toLocaleString('en-HK')
    if (min && max) return '预算 HK$' + min + '–' + max
    if (max) return '预算 ≤ HK$' + max
    if (min) return '预算 ≥ HK$' + min
    return '预算面议'
}
</script>
<script setup lang="ts">
import { HlAvatar, HlCard, HlIcon, HlImage } from '@/design'
import { plainText } from '../api'
import MatchMeter from './MatchMeter.vue'
defineProps<{ post: Partial<MeshPost>; mode: 'market' | 'rental'; preview?: boolean }>()
</script>
<template>
    <HlCard v-if="mode === 'market'" line="market" :interactive="!preview" class="listing product">
        <div class="cover">
            <HlImage v-if="post.images?.[0]" :key="post.images[0]" :src="post.images[0]" :alt="post.title || '商品照片'" ratio="1 / 1" />
            <HlIcon v-else name="image" :size="28" />
            <span v-if="post.saleStatus === 'sold' || post.saleStatus === 'reserved'" class="status">
                {{ post.saleStatus === 'sold' ? '已售' : '已预定' }}
            </span>
        </div>
        <div class="caption">
            <strong class="hl-numeric">{{ marketPrice(post.price) }}</strong>
            <small v-if="post.negotiable">可议价</small>
            <h3>{{ post.title || '商品名称' }}</h3>
            <footer>{{ [post.tradeLocation || post.region, post.createdAt?.slice(0, 10)].filter(Boolean).join(' · ') }}</footer>
        </div>
    </HlCard>
    <HlCard v-else line="rental" :interactive="!preview" class="listing rental">
        <header>
            <h3>{{ post.title || '租房信息标题' }}</h3>
            <strong class="hl-numeric">{{ rentalPrice(post) }}</strong>
        </header>
        <div class="meta">{{ [rentalLabel(post.rentalType), post.region, ...(post.roomTypes || []), post.leaseTerm, ...(post.habits || [])].filter(Boolean).join(' · ') }}</div>
        <p v-if="post.content">{{ plainText(post.content).slice(0, 120) }}</p>
        <footer>
            <HlAvatar :size="24" :name="post.authorName" :src="post.authorAvatar" />
            {{ post.authorName || '发布者' }}
            <time v-if="post.createdAt" :datetime="post.createdAt">{{ post.createdAt.slice(0, 10) }}</time>
            <MatchMeter v-if="post.matchScore != null" :score="post.matchScore" size="sm" />
        </footer>
    </HlCard>
</template>

<style scoped>
.listing { min-width: 0; overflow-wrap: anywhere; }
.product { height: 100%; padding: 0; overflow: hidden; }
.cover { position: relative; display: grid; place-items: center; aspect-ratio: 1; background: var(--hl-surface-sunken); color: var(--hl-ink-3); }
.cover .hl-image { position: absolute; inset: 0; height: 100%; border: 0; border-radius: 0; }
.status { position: absolute; top: 10px; left: 10px; padding: 2px 9px; border-radius: var(--hl-radius-pill); background: rgba(26, 29, 33, 0.72); color: #fff; font-size: 12px; }
.caption { padding: 12px 14px; }
.listing strong, .rental h3 { font-size: 16px; font-weight: 600; }
.listing h3, .rental p { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin: 0; }
.product h3 { font-size: 15px; font-weight: 500; line-height: 1.45; min-height: 2.9em; margin: 4px 0 8px; }
footer, small { font-size: 13px; color: var(--hl-ink-3); }
small { margin-left: 6px; }
.product footer { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rental { display: grid; gap: 8px; }
.rental header, .rental footer { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.rental header { justify-content: space-between; }
.rental .meta, .rental p { font-size: 14px; color: var(--hl-ink-2); }
.rental .match-meter { margin-left: auto; }
@media (max-width: 639px) {
    .caption { padding: 10px; }
    .product h3 { font-size: 14px; }
    .product footer, small { font-size: 12px; }
}
</style>
