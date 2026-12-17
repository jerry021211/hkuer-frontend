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
                    :name="item.kind === 'error' ? 'x' : item.kind === 'success' ? 'check' : 'bell'"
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
    max-width: 100%;
    overflow-wrap: anywhere;
    border-radius: var(--hl-radius-md);
    background: var(--hl-surface-raised);
    color: var(--hl-ink);
    font-size: var(--hl-text-sm);
    font-weight: 500;
    box-shadow: var(--hl-shadow-float);
    cursor: pointer;
    animation: hl-fade-up var(--hl-dur-state) var(--hl-ease-out);
}

.hl-toast--success .hl-icon {
    color: var(--hl-accent-text);
}

.hl-toast--error .hl-icon {
    color: var(--hl-danger-text);
}
</style>
