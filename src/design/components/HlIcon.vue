<script setup lang="ts">
const props = withDefaults(
    defineProps<{
        name: string
        size?: number
        strokeWidth?: number
    }>(),
    {
        size: 18,
        strokeWidth: 1.7
    }
)

const paths: Record<string, string> = {
    dislike: 'M7 3H3v12h4M7 13l5 8a3 3 0 0 0 2-3l-1-4h6a2 2 0 0 0 2-2l-2-8a2 2 0 0 0-2-1H7Z',
    send: 'm22 2-7 20-4-9-9-4ZM22 2 11 13',
    user: 'M20 21v-2a7 7 0 0 0-14 0v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
    home: 'm3 10 9-8 9 8M5 9v12h14V9M9 21v-8h6v8',
    document: 'M5 2h10l4 4v16H5ZM14 2v6h5M8 12h8M8 16h8',
    folder: 'M2 7V5a2 2 0 0 1 2-2h5l2 3h9v3H5l-3 11h17l3-11H5',
    users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 4a4 4 0 0 1 0 7M22 21v-2a4 4 0 0 0-3-3.9',
    edit: 'm16 3 5 5M4 16 17 3a2 2 0 0 1 4 4L8 20l-5 1Z',
    star: 'm12 2 3.1 6.3 7 .9-5.1 5 1.2 7-6.2-3.3L5.8 21l1.2-7L2 9.2l6.9-.9Z',
    empty: 'M20 16a9 9 0 0 0-13-12M3 7a9 9 0 0 0 1 10l-2 5 6-2a9 9 0 0 0 9-1M2 2l20 20',
    search: 'M21 21l-5-5 M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16',
    plus: 'M12 5v14M5 12h14',
    mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM2 6l10 7 10-7',
    chat: 'M21 11a9 9 0 0 1-9 9H4l-3 2 1-6A9 9 0 1 1 21 11Z',
    heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
    bookmark: 'M6 3h12v19l-6-4-6 4Z',
    share: 'M4 7h13l-4-4m4 4-4 4M20 17H7l4 4m-4-4 4-4',
    image: 'M3 3h18v18H3ZM3 17l6-6 4 4 3-3 5 5M8 7h.01',
    close: 'm6 6 12 12M6 18 18 6',
    arrow: 'm15 5-7 7 7 7',
    pin: 'M8 3h8l-1 7 4 4H5l4-4-1-7M12 14v8',
    bell: 'M5 17h14l-2-3V9a5 5 0 0 0-10 0v5l-2 3M10 21h4',
    more: 'M4 12h.01M12 12h.01M20 12h.01',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    tram: 'M6 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM4 12h16M8 19l-2 3M16 19l2 3M9 2h6M12 2v3M8.5 15.5h.01M15.5 15.5h.01',
    book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13ZM8 7h8M8 11h6',
    briefcase: 'M3 8h18v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8ZM8 8V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18',
    sparkles: 'M12 3l1.6 4.8L18.4 9.4l-4.8 1.6L12 15.8l-1.6-4.8-4.8-1.6 4.8-1.6L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z',
    tag: 'M3 11V4h7l10 10-7 7L3 11ZM7.5 8.5h.01',
    sun: 'M12 4V2M12 22v-2M4.93 4.93 3.52 3.52M20.48 20.48l-1.41-1.41M4 12H2M22 12h-2M4.93 19.07l-1.41 1.41M20.48 3.52l-1.41 1.41M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z',
    check: 'm5 12 5 5L20 7',
    x: 'm6 6 12 12M6 18 18 6',
    chevronRight: 'm9 5 7 7-7 7',
    flame: 'M12 3c2.5 3 5 5.5 5 9a5 5 0 1 1-10 0c0-1.9.8-3.7 2-5 .3 1.4 1.1 2.2 2 2.5C11 7.2 11.4 5 12 3Z',
    shield: 'M12 3l8 3v6c0 5-3.4 8.2-8 9-4.6-.8-8-4-8-9V6l8-3Z',
    mapPin: 'M12 21s7-5.7 7-11a7 7 0 1 0-14 0c0 5.3 7 11 7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
    pause: 'M8 5h3v14H8ZM13 5h3v14h-3Z',
    play: 'm7 5 12 7-12 7V5Z',
    zap: 'M13 2 4 14h7l-1 8 9-12h-7l1-8Z',
    menu: 'M4 6h16M4 12h16M4 18h16',
    flag: 'M4 21V4h13l-2.5 5L17 14H4',
    clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM12 6v6l4 2',
    layout: 'M3 3h7v9H3ZM14 3h7v5h-7ZM14 12h7v9h-7ZM3 16h7v5H3Z',
    checkCircle: 'M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4 12 14.01l-3-3',
    externalLink: 'M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
    refresh: 'M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5'
}
</script>

<template>
    <svg
        class="hl-icon"
        :width="props.size"
        :height="props.size"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        :stroke-width="props.strokeWidth"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
    >
        <path :d="paths[props.name] || paths.more" />
    </svg>
</template>

<style scoped>
.hl-icon {
    display: inline-block;
    flex-shrink: 0;
    vertical-align: middle;
}
</style>
