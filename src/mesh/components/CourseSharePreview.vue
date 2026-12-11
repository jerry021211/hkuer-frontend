<script setup lang="ts">
import { ref, watch } from 'vue'
import QRCode from 'qrcode'
import { currentTheme, HlButton, HlSheet, HlState } from '@/design'
import type { Course } from '../course-api'
import { meshUser } from '../session'

const props = defineProps<{ open: boolean; course: Course; rating: number; comment: string }>()
const emit = defineEmits<{ 'update:open': [value: boolean] }>()
const image = ref(''), error = ref('')
let sequence = 0
function loadImage(src: string) {
    return new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = reject
        img.src = src
    })
}
async function generate() {
    const stamp = ++sequence
    image.value = ''
    error.value = ''
    try {
        const c = props.course
        const canvas = document.createElement('canvas')
        canvas.width = 800
        canvas.height = 1200
        const ctx = canvas.getContext('2d')
        if (!ctx) throw Error('当前浏览器无法生成图片')
        const styles = getComputedStyle(document.documentElement)
        const token = (name: string) => styles.getPropertyValue('--hl-' + name).trim()
        const [qr, logo] = await Promise.all([
            QRCode.toDataURL(location.origin + '/courses/' + c.id, { margin: 1, width: 150 }).then(loadImage),
            loadImage('/mesh-logo.svg')
        ])
        if (stamp !== sequence) return
        function box(x: number, y: number, w: number, h: number, radius: number, color: string) {
            ctx!.fillStyle = color
            ctx!.beginPath()
            ctx!.roundRect(x, y, w, h, radius)
            ctx!.fill()
        }
        function label(value: string, x: number, y: number, font: string, color = token('ink')) {
            ctx!.font = font
            ctx!.fillStyle = color
            ctx!.fillText(value, x, y)
        }
        function wrap(value: string, x: number, y: number, width: number, lineHeight: number, maxLines: number) {
            let line = '', row = 1
            for (const char of Array.from(value)) {
                if (ctx!.measureText(line + char).width <= width && char !== '\n') { line += char; continue }
                if (row === maxLines) {
                    while (ctx!.measureText(line + '…').width > width) line = Array.from(line).slice(0, -1).join('')
                    ctx!.fillText(line + '…', x, y)
                    return
                }
                ctx!.fillText(line, x, y)
                y += lineHeight
                row++
                line = char === '\n' ? '' : char
            }
            ctx!.fillText(line, x, y)
        }
        ctx.fillStyle = token('canvas')
        ctx.fillRect(0, 0, 800, 1200)
        box(24, 20, 752, 1158, 30, token('surface'))
        box(24, 20, 752, 100, 30, token('course-fill'))
        ctx.drawImage(logo, 44, 42, 58, 58)
        label('HKUmesh', 126, 84, 'bold 46px sans-serif', token('course-on-fill'))
        box(680, 42, 76, 42, 10, token('qa-fill'))
        label(c.level === 'UG' ? '本科' : '硕士', 692, 71, 'bold 23px sans-serif', token('qa-on-fill'))
        label(c.code, 50, 182, 'bold 42px monospace', token('course-text'))
        ctx.font = 'bold 52px sans-serif'
        ctx.fillStyle = token('ink')
        wrap(c.name, 50, 250, 690, 64, 3)
        const count = c.recommendCount + c.dislikeCount
        const rate = count ? Math.round(c.recommendCount / count * 100) : 50
        label(rate + '% 好评', 50, 465, 'bold 30px sans-serif')
        box(50, 480, 700, 18, 9, token('life-fill'))
        if (rate) box(50, 480, 700 * rate / 100, 18, 9, token('qa-fill'))
        label(c.recommendCount + ' 人推荐', 50, 525, '24px sans-serif')
        ctx.textAlign = 'right'
        label(c.dislikeCount + ' 人不推荐', 750, 525, '24px sans-serif')
        ctx.textAlign = 'left'
        if (props.rating) {
            box(50, 545, 220, 52, 12, token('sun'))
            label('★'.repeat(props.rating) + '☆'.repeat(5 - props.rating), 62, 584, '36px sans-serif', token('on-sun'))
        }
        if (props.comment) {
            box(50, 615, 700, 190, 16, token('canvas'))
            ctx.fillStyle = token('ink')
            ctx.font = '26px sans-serif'
            wrap('“' + props.comment + '”', 76, 657, 648, 38, 4)
        }
        label(c.subject, 50, 875, 'bold 34px sans-serif', token('course-text'))
        label('来 HKUmesh', 50, 940, 'bold 42px sans-serif')
        label('给港大课程打分吧！', 50, 997, 'bold 42px sans-serif')
        label(location.host, 50, 1043, '26px sans-serif')
        box(50, 1100, 520, 2, 1, token('stroke'))
        label(meshUser.value?.nickname || '社区同学', 50, 1145, '24px sans-serif')
        ctx.drawImage(qr, 610, 1020, 140, 140)
        label('扫码访问', 636, 1185, '20px sans-serif')
        image.value = canvas.toDataURL('image/png')
    } catch (e) {
        if (stamp === sequence) error.value = e instanceof Error ? e.message : '分享图片生成失败，请重试'
    }
}
watch([() => props.open, currentTheme, () => props.course.id, () => props.rating, () => props.comment], () => {
    if (props.open) void generate()
    else sequence++
}, { immediate: true })
</script>
<template>
    <HlSheet :open="open" title="课程分享图片" max-width="416px" @close="emit('update:open', false)">
        <HlState v-if="error" kind="error" :description="error" action-label="重试" @action="generate" />
        <p v-else-if="!image" role="status">图片正在生成中…</p>
        <img v-else class="poster" :src="image" :alt="course.code + ' 课程分享图片'" />
        <template #footer><a v-if="image" class="download" :href="image" :download="course.code + '-课程分享.png'">↓ 保存图片</a>
            <HlButton @click="emit('update:open', false)">关闭</HlButton></template>
    </HlSheet>
</template>
<style scoped>
.poster { display: block; width: 100%; border: var(--hl-sticker-border); border-radius: var(--hl-radius-md); }
.download { display: inline-flex; align-items: center; min-height: 44px; padding-inline: var(--hl-space-4); background: var(--hl-primary-bg); color: var(--hl-on-primary); border: var(--hl-sticker-border); border-radius: var(--hl-radius-pill); font-weight: 800; }
</style>
