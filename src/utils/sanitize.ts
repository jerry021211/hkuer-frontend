import DOMPurify from 'dompurify'

let hookRegistered = false

function ensureSafeLinkHook() {
    if (hookRegistered || typeof window === 'undefined') return
    hookRegistered = true
    DOMPurify.addHook('afterSanitizeAttributes', (node) => {
        if (node.tagName === 'A' && node.getAttribute('target') === '_blank') {
            node.setAttribute('rel', 'noopener noreferrer')
        }
    })
}

export function sanitizeHtml(html?: string | null): string {
    if (!html) return ''
    ensureSafeLinkHook()
    return DOMPurify.sanitize(html, {
        FORBID_ATTR: ['style', 'class'],
        FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'style'],
        ADD_ATTR: ['target']
    })
}
