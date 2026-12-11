<script setup lang="ts">
import { dismissToast, toastItems } from '../toast'
import HlIcon from './HlIcon.vue'
</script>

<template>
    <Teleport to="body">
        <div class="hl-layer hl-toast-host" role="status" aria-live="polite" aria-atomic="true">
            <div
                v-for="item in toastItems"
                :key="item.id"
                class="hl-toast"
                :class="`hl-toast--${item.kind}`"
                @click="dismissToast(item.id)"
            >
                <HlIcon
                    :name="item.kind === 'error' ? 'x' : item.kind === 'success' ? 'check' : 'sparkles'"
                    :size="16"
                />
                <span>{{ item.text }}</span>
            </div>
        </div>
    </Teleport>
</template>

<style scoped>
.hl-toast-host {
    position: fixed;
    top: calc(18px + env(safe-area-inset-top, 0px));
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--hl-z-toast);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    pointer-events: none;
    width: min(92vw, 420px);
}

.hl-toast {
    pointer-events: auto;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 16px;
    border-radius: var(--hl-radius-pill);
    border: var(--hl-sticker-border);
    background: var(--hl-surface);
    color: var(--hl-ink);
    font-size: var(--hl-text-sm);
    font-weight: 800;
    box-shadow: var(--hl-shadow-pop);
    cursor: pointer;
    animation: hl-fade-up var(--hl-dur-state) var(--hl-ease-out);
}

.hl-toast--success {
    background: var(--hl-qa-fill);
    color: var(--hl-qa-on-fill);
}

.hl-toast--error {
    background: var(--hl-danger);
    color: var(--hl-on-danger);
}

.hl-toast--info,
.hl-toast--loading {
    background: var(--hl-sun);
    color: var(--hl-on-sun);
}
</style>
