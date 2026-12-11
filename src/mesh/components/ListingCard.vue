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
import { HlAvatar, HlCard, HlChip, HlIcon, HlImage, HlTicket } from '@/design'
import { plainText } from '../api'
import MatchMeter from './MatchMeter.vue'
defineProps<{ post: Partial<MeshPost>; mode: 'market' | 'rental'; preview?: boolean }>()
</script>
<template>
    <HlTicket v-if="mode === 'market'" line="market" :interactive="!preview" class="listing ticket">
        <div class="cover">
            <HlImage v-if="post.images?.[0]" :key="post.images[0]" :src="post.images[0]" :alt="post.title || '商品照片'" ratio="4 / 3" />
            <div v-else class="placeholder"><HlIcon name="tag" :size="36" /></div>
            <HlChip class="sign" line="market" variant="minibus">二手</HlChip>
            <span v-if="post.saleStatus === 'sold' || post.saleStatus === 'reserved'" class="stamp" :class="{ sold: post.saleStatus === 'sold' }">
                {{ post.saleStatus === 'sold' ? '已售' : '已预定' }}
            </span>
        </div>
        <div class="caption"><h3>{{ post.title || '商品名称' }}</h3><small>{{ [post.brand, post.tradeLocation].filter(Boolean).join(' · ') }}</small></div>
        <template #stub>
            <strong class="price hl-mono">{{ marketPrice(post.price) }}</strong>
            <HlChip v-if="post.negotiable" variant="sun">可议价</HlChip>
            <small v-if="post.createdAt || post.tradeLocation" class="date">{{ post.createdAt?.slice(0, 10) || post.tradeLocation }}</small>
        </template>
    </HlTicket>
    <HlCard v-else line="rental" variant="keycard" :interactive="!preview" class="listing keycard">
        <header><HlChip line="rental" variant="minibus">{{ rentalLabel(post.rentalType) }}</HlChip>
            <MatchMeter v-if="post.matchScore != null" :score="post.matchScore" size="sm" /></header>
        <h3>{{ post.title || '租房信息标题' }}</h3>
        <strong class="rent hl-mono">{{ rentalPrice(post) }}</strong>
        <div class="chips"><HlChip v-for="(label, i) in [post.region, ...(post.roomTypes || []), ...(post.habits || [])].filter(Boolean)"
            :key="i" line="rental" variant="soft">{{ label }}</HlChip></div>
        <p v-if="post.content">{{ plainText(post.content).slice(0, 120) }}</p>
        <footer><HlAvatar :size="24" :name="post.authorName" :src="post.authorAvatar" />{{ post.authorName || '发布者' }}
            <time v-if="post.createdAt" :datetime="post.createdAt">{{ post.createdAt.slice(0, 10) }}</time></footer>
    </HlCard>
</template>
<style scoped>
.listing { min-width: 0; overflow-wrap: anywhere; box-shadow: var(--hl-shadow-pop-sm); }
.ticket :deep(.hl-ticket__body) { padding: 0; }
.ticket :deep(.hl-ticket__stub) { flex-wrap: wrap; justify-content: flex-start; gap: var(--hl-space-1); background: var(--hl-surface); }
.cover { position: relative; background: var(--hl-market-soft); border-bottom: var(--hl-sticker-border); }
.cover .hl-image { border: 0; border-radius: 0; }
.placeholder { display: grid; place-items: center; aspect-ratio: 4/3; color: var(--hl-market-text); }
.sign, .stamp { position: absolute; z-index: 1; }
.sign { top: var(--hl-space-2); left: var(--hl-space-2); }
.stamp { right: var(--hl-space-2); bottom: var(--hl-space-2); transform: rotate(-7deg); background: var(--hl-sun); color: var(--hl-on-sun); border: var(--hl-sticker-border); border-radius: var(--hl-radius-sm); padding: var(--hl-space-1) var(--hl-space-2); font-weight: 900; }
.stamp.sold { background: var(--hl-danger-soft); color: var(--hl-danger-text); border-color: var(--hl-danger-text); }
.caption { padding: var(--hl-space-2) var(--hl-space-3); }
.listing h3, .keycard p { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin: 0; }
.listing h3 { font-size: var(--hl-text-lg); line-height: 1.3; }
.listing small, .keycard footer, .keycard p { font-size: var(--hl-text-sm); color: var(--hl-ink-2); }
.price { background: var(--hl-market-fill); color: var(--hl-market-on-fill); padding: 0 var(--hl-space-2); border-radius: var(--hl-radius-pill); }
.date { margin-left: auto; }
.keycard { display: grid; gap: var(--hl-space-2); border: var(--hl-sticker-border); }
.keycard header, .keycard footer, .chips { display: flex; align-items: center; flex-wrap: wrap; gap: var(--hl-space-2); }
.keycard header { justify-content: space-between; }
.keycard footer { padding-top: var(--hl-space-2); border-top: var(--hl-card-border); }
.keycard time { margin-inline-start: auto; }
.rent { color: var(--hl-rental-text); font-size: var(--hl-text-lg); }
.chips:empty, .caption small:empty { display: none; }
.chips .hl-chip { white-space: normal; }
</style>
