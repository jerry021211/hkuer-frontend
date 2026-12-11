<script setup lang="ts">
const props = withDefaults(
    defineProps<{
        variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'line' | 'lime' | 'sun'
        size?: 'sm' | 'md' | 'lg'
        type?: 'button' | 'submit' | 'reset'
        loading?: boolean
        disabled?: boolean
        block?: boolean
        iconOnly?: boolean
        ariaLabel?: string
    }>(),
    {
        variant: 'secondary',
        size: 'md',
        type: 'button',
        loading: false,
        disabled: false,
        block: false,
        iconOnly: false
    }
)
</script>

<template>
    <button
        :type="props.type"
        class="hl-btn hl-tactile"
        :class="[
            `hl-btn--${props.variant}`,
            `hl-btn--${props.size}`,
            { 'hl-btn--block': props.block, 'hl-btn--icon': props.iconOnly, 'hl-btn--loading': props.loading }
        ]"
        :disabled="props.disabled || props.loading"
        :aria-label="props.ariaLabel"
        :aria-busy="props.loading || undefined"
    >
        <span v-if="props.loading" class="hl-btn__spinner" aria-hidden="true" />
        <slot />
    </button>
</template>

<style scoped>
.hl-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    border-radius: var(--hl-radius-pill);
    border: var(--hl-sticker-border);
    font-weight: 800;
    line-height: 1;
    cursor: pointer;
    user-select: none;
    white-space: nowrap;
    background: var(--hl-surface);
    color: var(--hl-ink);
}

.hl-btn--sm {
    min-height: 36px;
    padding: 0 14px;
    font-size: var(--hl-text-sm);
}

.hl-btn--md {
    min-height: 42px;
    padding: 0 18px;
    font-size: var(--hl-text-md);
}

.hl-btn--lg {
    min-height: 48px;
    padding: 0 24px;
    font-size: var(--hl-text-md);
}

.hl-btn--icon {
    padding: 0;
    width: 42px;
    min-width: 42px;
}

.hl-btn--icon.hl-btn--sm {
    width: 36px;
    min-width: 36px;
}

.hl-btn--icon.hl-btn--lg {
    width: 48px;
    min-width: 48px;
}

@media (max-width: 1023.98px) {
    .hl-btn--sm,
    .hl-btn--md {
        min-height: 44px;
    }
    .hl-btn--icon {
        width: 44px;
        min-width: 44px;
        min-height: 44px;
    }
}

.hl-btn--block {
    width: 100%;
}

.hl-btn--primary {
    background: var(--hl-primary-bg);
    color: var(--hl-on-primary);
    box-shadow: 3px 3px 0 var(--hl-primary-offset);
}

.hl-btn--secondary {
    background: var(--hl-surface);
    color: var(--hl-ink);
    box-shadow: var(--hl-shadow-pop-sm);
}

.hl-btn--ghost {
    background: transparent;
    border-color: transparent;
    color: var(--hl-ink-2);
    box-shadow: none;
}

.hl-btn--ghost:hover:not(:disabled) {
    background: var(--hl-surface-sunken);
    color: var(--hl-ink);
}

.hl-btn--line {
    background: var(--hl-line-fill);
    color: var(--hl-line-on-fill);
    box-shadow: var(--hl-shadow-pop-sm);
}

.hl-btn--lime {
    background: var(--hl-fab-bg);
    color: var(--hl-fab-ink);
    box-shadow: var(--hl-shadow-pop-sm);
}

.hl-btn--sun {
    background: var(--hl-sun);
    color: var(--hl-on-sun);
    box-shadow: var(--hl-shadow-pop-sm);
}

.hl-btn--danger {
    background: var(--hl-danger);
    color: var(--hl-on-danger);
    box-shadow: var(--hl-shadow-pop-sm);
}

.hl-btn:disabled {
    opacity: 0.52;
    cursor: not-allowed;
    transform: none;
}

.hl-btn__spinner {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 2px solid currentColor;
    border-right-color: transparent;
    animation: hl-spin 640ms linear infinite;
}

@keyframes hl-spin {
    to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
    .hl-btn__spinner {
        animation: none;
    }
}
</style>
