import type { RouteLocationNormalizedLoaded } from 'vue-router'

export type LineKey = 'qa' | 'course' | 'job' | 'life' | 'market' | 'rental' | 'activity'
export type ZoneKey = 'square' | 'course' | 'market'

export interface LineMeta {
    key: LineKey
    label: string
    zone: ZoneKey
    route: string
    icon: string
    createKind?: 'qa' | 'job' | 'life' | 'market' | 'rental'
    tagline: string
}

export interface ZoneMeta {
    key: ZoneKey
    label: string
    route: string
    icon: string
    lines: LineKey[]
}

export const LINES: LineMeta[] = [
    { key: 'qa', label: '问答', zone: 'square', route: '/home', icon: 'chat', createKind: 'qa', tagline: '向港大同学提问，分享经验' },
    { key: 'course', label: '课程', zone: 'course', route: '/courses', icon: 'book', tagline: '选课评价、资料与课程对比' },
    { key: 'job', label: '求职', zone: 'square', route: '/jobs', icon: 'briefcase', createKind: 'job', tagline: '内推、实习与面试经验' },
    { key: 'life', label: '生活', zone: 'square', route: '/life', icon: 'sparkles', createKind: 'life', tagline: '校园日常、美食与活动' },
    { key: 'activity', label: '活动', zone: 'square', route: '/activities', icon: 'flag', tagline: '校园活动与限时报名' },
    { key: 'market', label: '二手', zone: 'market', route: '/marketplace', icon: 'tag', createKind: 'market', tagline: '闲置物品转让与求购' },
    { key: 'rental', label: '租房', zone: 'market', route: '/rental', icon: 'home', createKind: 'rental', tagline: '发布房源与寻找室友' }
]

export const LINE_MAP: Record<LineKey, LineMeta> = Object.fromEntries(
    LINES.map((line) => [line.key, line])
) as Record<LineKey, LineMeta>

export const ZONES: ZoneMeta[] = [
    { key: 'square', label: '广场', route: '/home', icon: 'tram', lines: ['qa', 'job', 'life', 'activity'] },
    { key: 'course', label: '课程', route: '/courses', icon: 'book', lines: ['course'] },
    { key: 'market', label: '集市', route: '/marketplace', icon: 'tag', lines: ['market', 'rental'] }
]

export const CREATABLE_LINES: LineMeta[] = LINES.filter((line) => Boolean(line.createKind))

export const lineFromRoute = (route: Pick<RouteLocationNormalizedLoaded, 'path' | 'params' | 'meta'>): LineKey => {
    if (route.path.startsWith('/create/')) {
        const kind = String(route.params.kind || 'qa')
        if (kind in LINE_MAP) return kind as LineKey
    }
    const section = String(route.meta?.section || '')
    if (section in LINE_MAP) return section as LineKey
    if (route.path.startsWith('/courses')) return 'course'
    if (route.path.startsWith('/jobs')) return 'job'
    if (route.path.startsWith('/life')) return 'life'
    if (route.path.startsWith('/marketplace')) return 'market'
    if (route.path.startsWith('/rental') || route.path.startsWith('/roommates')) return 'rental'
    return 'qa'
}

export const zoneFromLine = (line: LineKey): ZoneKey => LINE_MAP[line].zone

export const deterministicTilt = (_seed: string, _maxDeg = 2): number => 0
