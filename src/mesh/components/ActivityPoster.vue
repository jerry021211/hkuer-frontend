<script setup lang="ts">
import { computed } from 'vue'
import type { Activity } from '../activity-api'

const props = defineProps<{ activity: Pick<Activity, 'category' | 'startsAt'> }>()
const date = computed(() => new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Hong_Kong', day: '2-digit', month: 'short'
}).format(new Date(props.activity.startsAt)))
</script>

<template>
    <div class="poster" :data-category="activity.category">
        <span>{{ activity.category }}</span>
        <time :datetime="activity.startsAt" aria-hidden="true">{{ date }}</time>
        <svg aria-hidden="true" viewBox="0 0 300 110" fill="none">
            <g v-if="activity.category === '体育'" transform="rotate(-18 200 55)">
                <rect v-for="i in 5" :key="i" :x="28+i*10" :y="-35+i*10" :width="296-i*20" :height="186-i*20" rx="67" stroke="currentColor" stroke-width="2"/>
                <circle cx="183" cy="36" r="35" fill="var(--highlight)"/>
                <path d="M148 36H218M183 1V71M158 12Q196 36 158 60M208 12Q170 36 208 60" stroke="var(--paper)" stroke-width="2"/>
            </g>
            <g v-else-if="activity.category === '文娱'">
                <circle cx="182" cy="85" r="75" fill="currentColor"/>
                <circle v-for="i in 7" :key="i" cx="182" cy="85" :r="29+i*6" stroke="var(--paper)" stroke-width=".8"/>
                <circle cx="182" cy="85" r="25" fill="var(--highlight)"/>
                <circle cx="182" cy="85" r="5" fill="var(--paper)"/>
                <path d="M241 33L248 8L255 33L279 39L255 45L248 71L241 45L216 39Z" fill="var(--highlight)"/>
            </g>
            <g v-else-if="activity.category === '招聘'">
                <path d="M40 110L166 28L226 76L273 21" stroke="currentColor" stroke-width="2" stroke-dasharray="5 5"/>
                <path d="M83 110V87L121 65V110M135 110V67L173 45V110M187 110V87L225 65V110M239 110V51L277 29V110" fill="currentColor"/>
                <path d="M218 30L283 6L254 60L248 36Z" fill="var(--highlight)"/>
                <path d="M248 36L283 6" stroke="var(--paper)" stroke-width="2"/>
            </g>
            <g v-else-if="activity.category === '讲座'">
                <path d="M68 24Q114 20 166 60Q212 20 264 24V95Q213 91 166 127Q113 91 68 95Z" fill="currentColor"/>
                <path d="M81 19Q116 19 166 54Q212 19 251 19M166 60V111" stroke="var(--paper)" stroke-width="3"/>
                <path d="M79 16Q118 16 166 51Q213 16 254 16" stroke="currentColor" stroke-width="2"/>
                <path d="M146 21L166 38L188 17L166 -5Z" fill="var(--highlight)"/>
            </g>
            <g v-else-if="activity.category === '社团'">
                <path d="M74 110a45 45 0 0 1 90 0M180 110a45 45 0 0 1 90 0" fill="currentColor"/>
                <circle cx="119" cy="38" r="21" fill="currentColor"/>
                <circle cx="225" cy="38" r="21" fill="currentColor"/>
                <circle cx="172" cy="64" r="21" fill="var(--highlight)"/>
                <path d="M130 110a47 47 0 0 1 84 0" fill="var(--highlight)"/>
            </g>
            <g v-else>
                <circle cx="197" cy="53" r="42" fill="var(--highlight)"/>
                <path d="M26 110L134 53L190 83L243 53L300 87V110Z" fill="currentColor"/>
                <path d="M153 110L246 61L300 91" stroke="var(--paper)" stroke-width="3"/>
            </g>
        </svg>
    </div>
</template>

<style scoped>
.poster {
    --paper: #e3ebe9;
    --highlight: #eb9f48;
    background: var(--paper);
    color: #245449;
    position: relative;
    overflow: hidden;
    height: 116px;
}
[data-category="讲座"] { --paper: #e2e9ff; --highlight: #ff9760; color: #4059a6; }
[data-category="体育"] { --paper: #ffead6; --highlight: #ff994b; color: #9c4617; }
[data-category="社团"] { --paper: #fbdfeb; --highlight: #e76b75; color: #8d3861; }
[data-category="招聘"] { --paper: #dbefea; --highlight: #e99827; color: #14675a; }
[data-category="文娱"] { --paper: #ece3fe; --highlight: #e7a22d; color: #594295; }
svg { position: absolute; inset: auto 0 0 auto; width: min(80%, 325px); }
span { position: absolute; z-index: 1; inset: 14px auto auto 16px; font-size: 13px; font-weight: 650; letter-spacing: .05em; }
time { position: absolute; inset: auto auto 10px 16px; font-size: 18px; font-weight: 650; line-height: 1.05; width: 46px; text-transform: uppercase; }
time::first-line { font-size: 32px; }
</style>
