import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'
import * as vue from 'vue'

const id = '984763827799129712'
const event = {
    id, status: 'PUBLISHED', phase: 'OPEN', capacity: 10, confirmedCount: 9,
    opensAt: '2026-12-20T00:00:00Z', closesAt: '2026-12-21T00:00:00Z',
    endsAt: '2026-12-22T00:00:00Z', serverNow: '2026-12-20T10:00:00Z'
}
const initial = { activityId: id, status: 'NONE', version: 0, eligible: true, canCancel: false }
const confirmed = { ...initial, status: 'CONFIRMED', version: 1, canCancel: true }
const cancelled = { ...initial, status: 'CANCELLED', version: 2 }
const source = async file => readFile(new URL('../src/mesh/' + file + '.ts', import.meta.url), 'utf8')
const compile = raw => ts.transpileModule(raw, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
}).outputText
const helperSource = compile(await source('activity'))
const registrationSource = compile(await source('useActivityRegistration'))

function setup(options = {}) {
    const account = vue.ref('alice')
    const store = new Map(), timers = new Map()
    const storage = {
        setItem: (k, v) => store.set(k, v),
        getItem: k => store.get(k),
        removeItem: k => store.delete(k)
    }
    const window = {
        setTimeout: fn => { const n = timers.size + 1; timers.set(n, fn); return n },
        clearTimeout: id => timers.delete(id), clearInterval() {}, removeEventListener() {}
    }
    const api = {
        detail: async () => event,
        mine: async () => initial,
        ...options
    }
    const functions = {}
    new Function('exports', 'sessionStorage', helperSource)(functions, storage)
    const callbacks = []
    const imports = {
        vue: { ...vue, onMounted() {}, onBeforeUnmount: fn => callbacks.push(fn) },
        './activity': functions,
        './activity-api': { activities: api },
        './useActivityAccount': { useActivityAccount: () => account }
    }
    const module = {}
    new Function('exports', 'require', 'window', 'document', registrationSource)(
        module, id => imports[id], window, { hidden: false, removeEventListener() {} })
    return {
        functions, account, store, timers,
        async start() {
            const scope = vue.effectScope()
            const form = scope.run(() => module.useActivityRegistration(id))
            await new Promise(resolve => setImmediate(resolve))
            return { ...form, close() { callbacks.splice(0).forEach(fn => fn()); scope.stop() } }
        }
    }
}

test('activity boundaries are half open, cancellation and stop override availability', () => {
    const { phaseAt, hkTime, countdown } = setup().functions
    const open = Date.parse(event.opensAt)
    assert.equal(phaseAt(event, open - 1), 'UPCOMING')
    assert.equal(phaseAt(event, open), 'OPEN')
    assert.equal(phaseAt(event, Date.parse(event.closesAt)), 'CLOSED')
    assert.equal(phaseAt(event, Date.parse(event.endsAt)), 'ENDED')
    assert.equal(phaseAt({ ...event, confirmedCount: 10 }, open), 'FULL')
    assert.equal(phaseAt({ ...event, status: 'STOPPED' }, open), 'CLOSED')
    assert.equal(phaseAt({ ...event, status: 'CANCELLED' }, open), 'CANCELLED')
    assert.match(hkTime('2026-12-20T16:05:00Z'), /21日.*00:05/)
    assert.equal(countdown(1), '00:00:01')
    assert.equal(countdown(-1), '00:00:00')
})

test('existing registration outranks full, stopped, muted and unverified states', () => {
    const { registrationAction: action, registrationLabel: label } = setup().functions
    assert.equal(action('FULL', 'alice', { ...confirmed, eligible: false }), 'cancel')
    assert.equal(action('CLOSED', 'alice', confirmed), 'cancel')
    assert.equal(action('CANCELLED', 'alice', confirmed), 'none')
    assert.equal(label({ ...event, status: 'CANCELLED' }, confirmed), '活动已取消')
    assert.equal(action('FULL', 'alice', initial), 'refresh')
    assert.equal(action('OPEN', undefined), 'login')
    assert.equal(action('OPEN', 'alice', { ...initial, eligible: false, reason: 'HKU_REQUIRED' }), 'verify')
    assert.equal(action('OPEN', 'alice', { ...initial, eligible: false, reason: 'MUTED' }), 'none')
    assert.equal(action('OPEN', 'alice', cancelled), 'register')
})

test('synchronous double click sends once; cancel and rejoin carry distinct keys and versions', async () => {
    const requests = []
    let current = initial
    const env = setup({
        mine: async () => current,
        submit: async (activity, action, body) => {
            assert.equal(activity, id)
            requests.push({ action, ...body })
            current = action === 'register' ? { ...confirmed, version: current.version + 1 } : cancelled
            return current
        }
    })
    const form = await env.start()
    await Promise.all([form.submit(), form.submit()])
    await form.submit()
    await form.submit()
    assert.deepEqual(requests.map(r => r.action), ['register', 'cancel', 'register'])
    assert.deepEqual(requests.map(r => r.expectedVersion), [0, 1, 2])
    assert.equal(new Set(requests.map(r => r.requestKey)).size, 3)
    assert.equal(env.store.size, 0)
    form.close()
})

test('timeout checks the receipt before retry, persists unknown result and reuses original key on manual retry', async () => {
    const bodies = [], checks = []
    const env = setup({
        submit: async (id, action, body) => {
            bodies.push(body)
            if (bodies.length === 1) throw Error('timeout')
            return confirmed
        },
        receipt: async (id, key) => { checks.push(key); throw Object.assign(Error(), { code: '404' }) }
    })
    let form = await env.start()
    await form.submit()
    assert.deepEqual(checks, [bodies[0].requestKey])
    assert.equal(form.canRetry.value, false)
    assert.equal(env.store.size, 1)
    form.close()
    form = await env.start()
    assert.equal(form.pending.value.requestKey, bodies[0].requestKey)
    await [...env.timers.values()][0]()
    assert.equal(form.canRetry.value, true)
    assert.equal(bodies.length, 1)
    await form.submit()
    assert.deepEqual(bodies[1], bodies[0])
    assert.equal(form.mine.value.version, 1)
    assert.equal(env.store.size, 0)
    form.close()
})

test('unknown response can resolve to a later cancellation without replaying the registration', async () => {
    const env = setup({
        submit: async () => { throw Error('timeout') },
        receipt: async () => cancelled
    })
    const form = await env.start()
    await form.submit()
    assert.equal(form.mine.value.status, 'CANCELLED')
    assert.equal(form.pending.value, undefined)
    assert.equal(form.action.value, 'register')
    form.close()
})

test('account switch aborts writes and ignores late results, preserving the original user’s receipt key', async () => {
    let finish, signal
    const env = setup({
        submit: (id, action, body, requestSignal) => {
            signal = requestSignal
            return new Promise(resolve => { finish = resolve })
        },
        receipt: async () => confirmed
    })
    const form = await env.start()
    const old = form.submit()
    env.account.value = 'bob'
    assert.equal(signal.aborted, true)
    assert.equal(form.pending.value, undefined)
    finish(confirmed)
    await old
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(form.mine.value.status, 'NONE')
    assert.equal(env.store.size, 1)
    env.account.value = 'alice'
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(form.mine.value.status, 'CONFIRMED')
    assert.equal(env.store.size, 0)
    form.close()
})

test('explicit conflict does not leave a pending operation and retry receives a fresh key', async () => {
    const keys = []
    const env = setup({
        submit: async (id, action, body) => {
            keys.push(body.requestKey)
            throw Object.assign(Error('名额已满'), { code: '409' })
        }
    })
    const form = await env.start()
    await form.submit()
    assert.equal(form.message.value, '名额已满')
    assert.equal(form.pending.value, undefined)
    await form.submit()
    assert.notEqual(keys[0], keys[1])
    form.close()
})
