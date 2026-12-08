import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

// Exercise the actual composable with Vue reactivity and a mocked HTTP boundary.
const apiModule = 'data:text/javascript,' + encodeURIComponent(`
export const getCommentPage = (...args) => globalThis.__commentPaginationApi.roots(...args);
export const getReplyPage = (...args) => globalThis.__commentPaginationApi.replies(...args);
`)
const source = await readFile(new URL('../src/composables/usePagedComments.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
    .replace(/from ['"]vue['"]/, `from '${import.meta.resolve('vue')}'`)
    .replace(/from ['"]\.\.\/api\/comment['"]/, `from '${apiModule}'`)
const { usePagedComments } = await import('data:text/javascript,' + encodeURIComponent(compiled))

const root = id => ({ callId: id, replyCount: 30, replies: [] })
const page = (records, nextCursor = null, total = records.length) => ({ records, nextCursor, total, hasMore: !!nextCursor })
const deferred = () => {
    let resolve, reject
    const promise = new Promise((yes, no) => { resolve = yes; reject = no })
    return { promise, resolve, reject }
}

test('roots load in bounded pages; replies remain unloaded until expanded and cache survives collapse', async () => {
    let replyCalls = 0
    const cursors = []
    globalThis.__commentPaginationApi = {
        roots: async (_id, cursor) => { cursors.push(cursor); return cursor ? page([root(2)], null, 2) : page([root(3)], 'next', 2) },
        replies: async () => { replyCalls++; return page([{ id: 100 }]) }
    }
    const state = usePagedComments(() => 'post', true)
    await state.reset()
    assert.equal(replyCalls, 0)
    assert.equal(state.total.value, 2)
    await state.loadMore()
    assert.deepEqual(cursors, [undefined, 'next'])
    assert.deepEqual(state.items.value.map(item => item.callId), [3, 2])
    const item = state.items.value[0]
    await state.toggleReplies(item)
    await state.toggleReplies(item)
    assert.equal(state.replies.value[3].expanded, false)
    await state.toggleReplies(item)
    assert.equal(replyCalls, 1)
    assert.equal(state.replies.value[3].expanded, true)
})

test('failed reply pagination retries the same cursor without losing already loaded replies', async () => {
    const cursors = []
    let fail = true
    globalThis.__commentPaginationApi = {
        roots: async () => page([root(3)]),
        replies: async (_id, _root, cursor) => {
            cursors.push(cursor)
            if (!cursor) return page([{ id: 100 }], 'reply-next', 2)
            if (fail) { fail = false; throw new Error('network') }
            return page([{ id: 99 }], null, 2)
        }
    }
    const state = usePagedComments(() => 1)
    await state.reset()
    const item = state.items.value[0]
    await state.loadReplies(item)
    await state.loadReplies(item)
    assert.equal(state.replies.value[3].error, 'network')
    assert.equal(item.replies.length, 1)
    await state.loadReplies(item)
    assert.deepEqual(cursors, [undefined, 'reply-next', 'reply-next'])
    assert.deepEqual(item.replies.map(reply => reply.id), [100, 99])
    assert.equal(state.replies.value[3].hasMore, false)
    assert.equal(state.replies.value[3].error, '')
})

test('switching posts ignores an older root request even when it finishes last', async () => {
    const old = deferred()
    let postId = 1
    globalThis.__commentPaginationApi = { roots: id => id === 1 ? old.promise : Promise.resolve(page([root(9)])) }
    const state = usePagedComments(() => postId)
    const first = state.reset()
    postId = 2
    await state.reset()
    old.resolve(page([root(1)]))
    await first
    assert.deepEqual(state.items.value.map(item => item.callId), [9])
    assert.equal(state.loading.value, false)
})

test('switching posts ignores in-flight replies and repeated clicks do not duplicate requests', async () => {
    const old = deferred()
    let postId = 1, calls = 0
    globalThis.__commentPaginationApi = {
        roots: async id => page([root(id)]),
        replies: () => { calls++; return old.promise }
    }
    const state = usePagedComments(() => postId)
    await state.reset()
    const item = state.items.value[0]
    const pending = state.loadReplies(item)
    await state.loadReplies(item)
    assert.equal(calls, 1)
    postId = 2
    await state.reset()
    old.resolve(page([{ id: 100 }]))
    await pending
    assert.deepEqual(state.items.value[0].replies, [])
    assert.deepEqual(state.replies.value, {})
})

test('refreshing a thread after posting replaces its page and ignores the older page response', async () => {
    const old = deferred()
    let calls = 0
    globalThis.__commentPaginationApi = {
        roots: async () => page([root(1)]),
        replies: () => ++calls === 1 ? old.promise : Promise.resolve(page([{ id: 102 }], 'next', 31))
    }
    const state = usePagedComments(() => 1)
    await state.reset()
    const item = state.items.value[0]
    const pending = state.loadReplies(item)
    await state.loadReplies(item, true)
    old.resolve(page([{ id: 100 }]))
    await pending
    assert.deepEqual(item.replies.map(reply => reply.id), [102])
    assert.equal(item.replyCount, 31)
    assert.equal(state.rootFor(item.replies[0]), item)
    assert.equal(state.replies.value[1].loading, false)
})

test('failed root page preserves cursor and existing items; overlapping records are not duplicated', async () => {
    let calls = 0
    const cursors = []
    globalThis.__commentPaginationApi = {
        roots: async (_id, cursor) => {
            cursors.push(cursor)
            if (++calls === 1) return page([root(3)], 'next', 3)
            if (calls === 2) throw new Error('offline')
            return page([root(3), root(2)], null, 3)
        }
    }
    const state = usePagedComments(() => 1)
    await state.reset()
    await state.loadMore()
    assert.equal(state.error.value, 'offline')
    assert.equal(state.items.value.length, 1)
    await state.loadMore()
    assert.deepEqual(cursors, [undefined, 'next', 'next'])
    assert.deepEqual(state.items.value.map(item => item.callId), [3, 2])
    assert.equal(state.error.value, '')
})
