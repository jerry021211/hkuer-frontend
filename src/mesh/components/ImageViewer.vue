<script setup lang="ts">
import { onBeforeUnmount, ref, watch, watchEffect } from 'vue'
import { HlButton, HlIcon } from '@/design'
import { lockDialog, unlockDialog } from '../dialog-lock'
const props = defineProps<{ open: boolean; gallery?: boolean; images: string[]; initial?: number; title?: string }>()
const emit = defineEmits<{ 'update:open': [value: boolean] }>()
const dialog = ref<HTMLDialogElement>()
const index = ref(0)
watch(() => [props.images, props.initial], () => {
    index.value = Math.max(0, Math.min(props.initial || 0, props.images.length - 1))
}, { immediate: true })
const lock = Symbol('image-viewer')
watchEffect(() => {
    const el = dialog.value
    if (!el) return
    if (props.open && props.images.length) {
        if (!el.open) {
            if (!props.gallery) index.value = Math.max(0, Math.min(props.initial || 0, props.images.length - 1))
            el.showModal()
            lockDialog(lock)
        } else if (index.value >= props.images.length) index.value = props.images.length - 1
    } else {
        if (el.open) el.close()
        unlockDialog(lock)
    }
}, { flush: 'post' })
onBeforeUnmount(() => unlockDialog(lock))
function slide(step: number) {
    if (props.images.length) index.value = (index.value + step + props.images.length) % props.images.length
}
</script>
<template>
    <div v-if="gallery && images.length" class="photo-gallery">
        <button type="button" class="enlarge" aria-label="放大图片" @click="emit('update:open', true)">
            <img :src="images[index]" :alt="title || '查看图片'" /><span><HlIcon name="search" /></span>
        </button>
        <div v-if="images.length > 1" class="controls">
            <HlButton size="sm" icon-only aria-label="上一张图片" @click="slide(-1)"><HlIcon name="arrow" /></HlButton>
            <output class="hl-mono">{{ index + 1 }} / {{ images.length }}</output>
            <HlButton size="sm" icon-only aria-label="下一张图片" @click="slide(1)"><HlIcon name="chevronRight" /></HlButton>
        </div>
    </div>
    <Teleport to="body">
        <dialog ref="dialog" class="hl-layer photo-viewer" :aria-label="title || '查看图片'"
            @cancel.prevent="emit('update:open', false)" @click.self="emit('update:open', false)"
            @keydown.left.prevent="slide(-1)" @keydown.right.prevent="slide(1)">
            <template v-if="open && images.length">
                <header><strong>{{ title || '查看图片' }}</strong><HlButton icon-only aria-label="关闭图片" autofocus @click="emit('update:open', false)"><HlIcon name="close" /></HlButton></header>
                <img :src="images[index]" :alt="title || '图片预览'" />
                <footer v-if="images.length > 1"><HlButton icon-only aria-label="上一张图片" @click="slide(-1)"><HlIcon name="arrow" /></HlButton>
                    <output class="hl-mono">{{ index + 1 }} / {{ images.length }}</output><HlButton icon-only aria-label="下一张图片" @click="slide(1)"><HlIcon name="chevronRight" /></HlButton></footer>
            </template>
        </dialog>
    </Teleport>
</template>
<style scoped>
.photo-gallery { min-width: 0; }
.enlarge { overflow: hidden; border-radius: var(--hl-radius-md); position: relative; width: 100%; display: block; padding: 0; border: 0; background: var(--hl-surface-sunken); cursor: zoom-in; }
.enlarge img { display: block; width: 100%; aspect-ratio: 16/10; object-fit: contain; }
.enlarge span { position: absolute; bottom: var(--hl-space-2); right: var(--hl-space-2); padding: var(--hl-space-2); display: grid; place-items: center; border: var(--hl-card-border); border-radius: var(--hl-radius-md); color: var(--hl-ink); background: var(--hl-surface); }
.controls { display: flex; justify-content: center; gap: var(--hl-space-3); align-items: center; padding: var(--hl-space-2); }
.controls button { min-width: 44px; }
.photo-viewer { width: min(95vw, 90rem); max-height: 95dvh; margin: auto; padding: var(--hl-space-4); border: var(--hl-card-border); border-radius: var(--hl-radius-tile); background: var(--hl-surface); color: var(--hl-ink); box-shadow: var(--hl-shadow-float); }
.photo-viewer::backdrop { background: var(--hl-backdrop); }
.photo-viewer[open] { display: grid; gap: var(--hl-space-3); }
.photo-viewer header, .photo-viewer footer { display: flex; align-items: center; justify-content: space-between; gap: var(--hl-space-3); }
.photo-viewer strong { font-weight: 600; min-width: 0; overflow-wrap: anywhere; }
.photo-viewer img { width: 100%; height: min(68dvh, 60rem); object-fit: contain; background: var(--hl-surface-sunken); border-radius: var(--hl-radius-md); }
.photo-viewer footer { justify-content: center; }
</style>
