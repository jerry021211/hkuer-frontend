<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'
import { lockDialog, unlockDialog } from '@/mesh/dialog-lock'
import HlIcon from './HlIcon.vue'

const props = withDefaults(
    defineProps<{
        open: boolean
        title?: string
        maxWidth?: string
        closable?: boolean
    }>(),
    {
        maxWidth: '520px',
        closable: true
    }
)

const emit = defineEmits<{
    close: []
}>()

const lockKey = Symbol('hl-sheet')
let backdropPointerDown = false

const onBackdropPointerDown = (event: PointerEvent) => {
    backdropPointerDown = event.target === event.currentTarget
}

const onBackdropClick = () => {
    const shouldClose = backdropPointerDown && props.closable
    backdropPointerDown = false
    if (shouldClose) {
        emit('close')
    }
}

const onKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && props.closable && props.open) {
        emit('close')
    }
}

watch(
    () => props.open,
    (isOpen) => {
        if (typeof window === 'undefined') return
        if (isOpen) {
            backdropPointerDown = false
            lockDialog(lockKey)
            window.addEventListener('keydown', onKeydown)
        } else {
            backdropPointerDown = false
            unlockDialog(lockKey)
            window.removeEventListener('keydown', onKeydown)
        }
    },
    { immediate: true }
)

onBeforeUnmount(() => {
    if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKeydown)
    }
    unlockDialog(lockKey)
})
</script>

<template>
    <Teleport to="body">
        <div
            v-if="props.open"
            class="hl-layer hl-sheet-backdrop"
            role="presentation"
            @pointerdown="onBackdropPointerDown"
            @click.self="onBackdropClick"
        >
            <section
                class="hl-sheet"
                role="dialog"
                aria-modal="true"
                :aria-label="props.title || '弹窗'"
                :style="{ '--hl-sheet-max': props.maxWidth }"
            >
                <div class="hl-sheet__grabber" aria-hidden="true" />
                <header v-if="props.title || props.closable" class="hl-sheet__head">
                    <h2 v-if="props.title" class="hl-sheet__title">{{ props.title }}</h2>
                    <button
                        v-if="props.closable"
                        type="button"
                        class="hl-sheet__close hl-tactile"
                        aria-label="关闭"
                        @click="emit('close')"
                    >
                        <HlIcon name="close" :size="18" />
                    </button>
                </header>
                <div class="hl-sheet__body">
                    <slot />
                </div>
                <footer v-if="$slots.footer" class="hl-sheet__footer">
                    <slot name="footer" />
                </footer>
            </section>
        </div>
    </Teleport>
</template>

<style scoped>
.hl-sheet-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--hl-z-sheet);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: var(--hl-backdrop);
}

.hl-sheet {
    width: 100%;
    max-width: var(--hl-sheet-max, 520px);
    max-height: min(86dvh, 760px);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border-radius: var(--hl-radius-tile);
    background: var(--hl-surface-raised);
    box-shadow: var(--hl-shadow-float);
    animation: hl-fade-up var(--hl-dur-state) var(--hl-ease-out);
}

.hl-sheet__grabber {
    display: none;
}

.hl-sheet__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 20px;
    border-bottom: 1px solid var(--hl-stroke);
}

.hl-sheet__title {
    margin: 0;
    font-size: var(--hl-text-lg);
    font-weight: 600;
    color: var(--hl-ink);
}

.hl-sheet__close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: var(--hl-radius-md);
    border: 0;
    background: transparent;
    color: var(--hl-ink-2);
    cursor: pointer;
}

.hl-sheet__close:hover {
    background: var(--hl-surface-sunken);
}

.hl-sheet__body {
    overflow-y: auto;
    padding: 18px 20px;
}

.hl-sheet__footer {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    padding: 12px 20px calc(16px + env(safe-area-inset-bottom, 0px));
    border-top: 1px solid var(--hl-stroke);
}

@media (max-width: 1023.98px) {
    .hl-sheet-backdrop {
        align-items: flex-end;
        padding: 0;
    }

    .hl-sheet {
        max-width: 100%;
        max-height: 88dvh;
        border-radius: var(--hl-radius-sheet) var(--hl-radius-sheet) 0 0;
    }

    .hl-sheet__grabber {
        display: block;
        width: 44px;
        height: 5px;
        border-radius: var(--hl-radius-pill);
        background: var(--hl-control-border);
        margin: 10px auto 0;
    }

    .hl-sheet__close {
        width: 44px;
        height: 44px;
    }

    .hl-sheet__body {
        padding-bottom: calc(20px + env(safe-area-inset-bottom, 0px));
    }
}
</style>
