import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

const rawSource = await readFile(new URL('../src/utils/request.ts', import.meta.url), 'utf8')
let instanceSeq = 0

async function loadRequestModule(apiBaseUrl = '') {
    const id = ++instanceSeq
    const calls = { create: [], get: [], post: [], adapter: [] }
    const state = {
        cookie: '',
        csrfBootstrapHandler: async () => {
            state.cookie = 'XSRF-TOKEN=bootstrapped-token'
            return { data: { code: '200', data: { csrfToken: 'bootstrapped-token' } } }
        },
        rawPostHandler: async () => ({
            data: { code: '200', data: { userId: 'u1', accessExpiresAt: Date.now() + 900000 } },
        }),
        adapterHandler: async (config) => ({ data: { code: '200', data: { ok: true } }, config }),
        requestInterceptors: [],
        responseInterceptors: [],
        clearedUser: 0,
        clearedTokens: 0,
        redirected: 0,
    }

    const mockKey = `__csrfTestMock_${id}`
    globalThis[mockKey] = {
        create: (cfg) => calls.create.push(cfg),
        get: (...args) => {
            calls.get.push(args)
            return state.csrfBootstrapHandler(...args)
        },
        post: (...args) => {
            calls.post.push(args)
            return state.rawPostHandler(...args)
        },
        requestInterceptors: state.requestInterceptors,
        responseInterceptors: state.responseInterceptors,
        adapter: (config) => {
            calls.adapter.push(config)
            return state.adapterHandler(config)
        },
        clearUser: () => {
            state.clearedUser++
        },
        clearTokens: () => {
            state.clearedTokens++
        },
        push: async () => {
            state.redirected++
        },
    }

    const store = new Map()
    globalThis.document = {
        get cookie() {
            return state.cookie
        },
        set cookie(v) {
            state.cookie = v
        },
    }
    globalThis.window = {
        location: { origin: 'http://localhost:5173', pathname: '/home', search: '', href: '' },
        dispatchEvent: () => true,
    }
    globalThis.localStorage = {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
    }

    const axiosStub = 'data:text/javascript,' + encodeURIComponent(`
const mock = globalThis.${mockKey};
function makeHeaders(init = {}) {
  const bag = { ...init };
  return {
    ...bag,
    set(k, v) { bag[k] = v; this[k] = v; },
    get(k) { return bag[k]; },
  };
}
function create(baseConfig) {
  mock.create(baseConfig);
  const instance = async (config) => {
    let cfg = { ...config, headers: makeHeaders(config.headers) };
    for (const fn of mock.requestInterceptors) {
      cfg = await fn(cfg);
    }
    try {
      const response = await mock.adapter(cfg);
      let out = response;
      for (const [onOk] of mock.responseInterceptors) {
        out = await onOk(out);
      }
      return out;
    } catch (err) {
      err.config = err.config || cfg;
      for (const [, onErr] of mock.responseInterceptors) {
        return await onErr(err);
      }
      throw err;
    }
  };
  instance.interceptors = {
    request: { use: (ok) => mock.requestInterceptors.push(ok) },
    response: { use: (ok, err) => mock.responseInterceptors.push([ok, err]) },
  };
  return instance;
}
export default {
  create,
  get: (...args) => mock.get(...args),
  post: (...args) => mock.post(...args),
  isCancel: () => false,
};
`)
    const configStub = 'data:text/javascript,' + encodeURIComponent(`export const API_BASE_URL = ${JSON.stringify(apiBaseUrl)};`)
    const routerStub = 'data:text/javascript,' + encodeURIComponent(`export default { push: () => globalThis.${mockKey}.push() };`)
    const authStub = 'data:text/javascript,' + encodeURIComponent(`export const clearCachedUserInfo = () => globalThis.${mockKey}.clearUser();`)
    const tokenStub = 'data:text/javascript,' + encodeURIComponent(`export const tokenManager = { clearTokens: () => globalThis.${mockKey}.clearTokens() };`)

    const compiled = ts
        .transpileModule(rawSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
        .outputText
        .replace(/import\.meta\.env\.DEV/g, 'false')
        .replace(/from ['"]axios['"]/, `from '${axiosStub}'`)
        .replace(/from ['"]\.\/config['"]/, `from '${configStub}'`)
        .replace(/from ['"]@\/router['"]/, `from '${routerStub}'`)
        .replace(/from ['"]\.\/auth['"]/, `from '${authStub}'`)
        .replace(/from ['"]\.\/token['"]/, `from '${tokenStub}'`)

    const mod = await import('data:text/javascript,' + encodeURIComponent(compiled))
    return { mod, calls, state, store }
}

test('readCsrfToken matches exact XSRF-TOKEN cookie, preserves equals signs, and tolerates malformed percent escapes', async () => {
    const { mod, state } = await loadRequestModule()
    state.cookie = 'MY_XSRF-TOKEN=wrong; a=1; XSRF-TOKEN=abc%3D123=tail; other=2'
    assert.equal(mod.readCsrfToken(), 'abc=123=tail')
    state.cookie = 'XSRF-TOKEN=%E0%A4%A'
    assert.equal(mod.readCsrfToken(), '%E0%A4%A')
    state.cookie = ''
    assert.equal(mod.readCsrfToken(), null)
})

test('ensureCsrfToken coalesces bootstraps, surfaces failures without silent headerless writes, and retries cleanly', async () => {
    const { mod, calls, state } = await loadRequestModule()
    let fail = true
    state.csrfBootstrapHandler = async () => {
        if (fail) {
            fail = false
            throw new Error('offline')
        }
        state.cookie = 'XSRF-TOKEN=fresh-after-retry'
        return { data: { code: '200', data: { csrfToken: 'fresh-after-retry' } } }
    }

    await assert.rejects(() => mod.ensureCsrfToken(), { code: 'CSRF_BOOTSTRAP_FAILED' })
    assert.equal(calls.get.length, 1)

    const [t1, t2] = await Promise.all([mod.ensureCsrfToken(), mod.ensureCsrfToken()])
    assert.equal(t1, 'fresh-after-retry')
    assert.equal(t2, 'fresh-after-retry')
    assert.equal(calls.get.length, 2)
    assert.equal(calls.get[1][1].xsrfCookieName, '')
})

test('disables built-in Axios XSRF and attaches X-XSRF-TOKEN only on state-changing methods', async () => {
    const { mod, calls, state } = await loadRequestModule()
    assert.equal(calls.create[0].xsrfCookieName, '')
    assert.equal(calls.create[0].xsrfHeaderName, '')

    state.cookie = 'XSRF-TOKEN=existing-token'
    await mod.default({ method: 'get', url: '/java/mesh/public/home' })
    assert.equal(calls.adapter[0].headers['X-XSRF-TOKEN'], undefined)

    for (const method of ['post', 'put', 'delete', 'patch']) {
        await mod.default({ method, url: '/java/post/create' })
    }
    for (let i = 1; i <= 4; i++) {
        assert.equal(calls.adapter[i].headers['X-XSRF-TOKEN'], 'existing-token')
    }
})

test('protected and public writes recover once from pre-handler CSRF 403 after out-of-order cookie rotation', async () => {
    const { mod, calls, state } = await loadRequestModule()
    state.cookie = 'XSRF-TOKEN=stale-token'
    let attempts = 0
    state.adapterHandler = async (config) => {
        attempts++
        if (attempts === 1) {
            // Simulate a delayed GET rotating the browser cookie after the POST sampled stale-token.
            state.cookie = 'XSRF-TOKEN=rotated-by-get'
            throw {
                config,
                response: { status: 403, data: { code: '403', msg: 'Invalid or missing CSRF token' } },
            }
        }
        return { data: { code: '200', data: { saved: true } }, config }
    }

    // Exercise a public write route (e.g. /java/user/login) to confirm CSRF recovery runs before public-path rejection.
    const result = await mod.default({ method: 'post', url: '/java/user/login' })
    assert.deepEqual(result, { saved: true })
    assert.equal(calls.adapter.length, 2)
    assert.equal(calls.adapter[0].headers['X-XSRF-TOKEN'], 'stale-token')
    assert.equal(calls.adapter[1].headers['X-XSRF-TOKEN'], 'rotated-by-get')
    assert.equal(calls.get.length, 0)
})

test('401 replay uses latest cookie and raw refresh recovers from CSRF 403 without wiping valid local session', async () => {
    const { mod, calls, state } = await loadRequestModule()
    mod.recordAccessSession(Date.now() + 900000)
    state.cookie = 'XSRF-TOKEN=before-refresh'

    let refreshAttempts = 0
    state.rawPostHandler = async () => {
        refreshAttempts++
        if (refreshAttempts === 1) {
            state.cookie = 'XSRF-TOKEN=after-csrf-rotate'
            throw { response: { status: 403, data: { code: '403', msg: 'Invalid or missing CSRF token' } } }
        }
        return { data: { code: '200', data: { userId: 'u1', accessExpiresAt: Date.now() + 900000 } } }
    }

    let writeAttempts = 0
    state.adapterHandler = async (config) => {
        writeAttempts++
        if (writeAttempts === 1) {
            throw { config, response: { status: 401, data: { code: '401', msg: 'expired' } } }
        }
        return { data: { code: '200', data: { replayed: true } }, config }
    }

    const res = await mod.default({ method: 'post', url: '/java/post/create' })
    assert.deepEqual(res, { replayed: true })
    assert.equal(calls.post.length, 2)
    assert.equal(calls.post[0][2].headers['X-XSRF-TOKEN'], 'before-refresh')
    assert.equal(calls.post[1][2].headers['X-XSRF-TOKEN'], 'after-csrf-rotate')
    assert.equal(calls.adapter[1].headers['X-XSRF-TOKEN'], 'after-csrf-rotate')
    assert.equal(mod.hasAccessSession(), true)
    assert.equal(state.clearedUser, 0)
})

test('persistent CSRF 403 during refresh does not clear valid local session state', async () => {
    const { mod, state } = await loadRequestModule()
    mod.recordAccessSession(Date.now() + 900000)
    state.cookie = 'XSRF-TOKEN=stuck-token'
    state.csrfBootstrapHandler = async () => ({ data: { code: '200', data: { csrfToken: 'stuck-token' } } })
    state.rawPostHandler = async () => {
        throw { response: { status: 403, data: { code: '403', msg: 'Invalid or missing CSRF token' } } }
    }
    state.adapterHandler = async (config) => {
        throw { config, response: { status: 401, data: { code: '401', msg: 'expired' } } }
    }

    await assert.rejects(() => mod.default({ method: 'post', url: '/java/post/create' }))
    assert.equal(mod.hasAccessSession(), true)
    assert.equal(state.clearedUser, 0)
    assert.equal(state.clearedTokens, 0)
})

test('banned-user raw logout retries once on CSRF 403', async () => {
    const { mod, calls, state } = await loadRequestModule()
    state.cookie = 'XSRF-TOKEN=old-logout-token'
    let logoutAttempts = 0
    state.rawPostHandler = async () => {
        logoutAttempts++
        if (logoutAttempts === 1) {
            state.cookie = 'XSRF-TOKEN=fresh-logout-token'
            throw { response: { status: 403, data: { code: '403', msg: 'Invalid or missing CSRF token' } } }
        }
        return { data: { code: '200', data: 'ok' } }
    }
    state.adapterHandler = async (config) => {
        throw { config, response: { status: 403, data: { code: 'BANNED', msg: 'banned' } } }
    }

    mod.default({ method: 'get', url: '/java/user/whoami_frontend' })
    await new Promise((r) => setTimeout(r, 30))
    assert.equal(calls.post.length, 2)
    assert.equal(calls.post[0][0], '/java/user/logout')
    assert.equal(calls.post[0][2].headers['X-XSRF-TOKEN'], 'old-logout-token')
    assert.equal(calls.post[1][2].headers['X-XSRF-TOKEN'], 'fresh-logout-token')
})

test('cross-origin API_BASE_URL ignores frontend document.cookie and bootstraps from API origin', async () => {
    const { mod, calls, state } = await loadRequestModule('https://api.example.com')
    state.cookie = 'XSRF-TOKEN=wrong-frontend-host-cookie'
    state.csrfBootstrapHandler = async () => ({
        data: { code: '200', data: { csrfToken: 'api-origin-token' } },
    })

    const token = await mod.ensureCsrfToken()
    assert.equal(token, 'api-origin-token')
    assert.equal(calls.get.length, 1)
    assert.equal(calls.get[0][0], 'https://api.example.com/java/user/csrf')
})

test('atomic access session storage clamps malformed refreshAfter <= expiresAt', async () => {
    const { mod, store, calls, state } = await loadRequestModule()
    const expiresAt = Date.now() + 20000
    mod.recordAccessSession(expiresAt)
    const raw = JSON.parse(store.get('auth_access_session'))
    assert.equal(raw.expiresAt, expiresAt)
    assert.ok(raw.refreshAfter <= raw.expiresAt)
    assert.ok(raw.refreshAfter >= expiresAt - 5000)

    // Seed a malformed record whose refreshAfter exceeds expiresAt (already past expiresAt) and confirm refresh triggers.
    state.cookie = 'XSRF-TOKEN=valid-csrf'
    const pastExpiry = Date.now() - 1000
    store.set('auth_access_session', JSON.stringify({ expiresAt: pastExpiry, refreshAfter: pastExpiry + 60000 }))
    await mod.default({ method: 'get', url: '/java/user/whoami_frontend' })
    assert.equal(calls.post.length, 1)
    assert.equal(calls.post[0][0], '/java/user/refresh')
    assert.equal(calls.post[0][2].timeout, 10000)
})

test('protected write CSRF replay aborts if session generation changed in another tab', async () => {
    const { mod, calls, state } = await loadRequestModule()
    mod.recordAccessSession(Date.now() + 900000)
    state.cookie = 'XSRF-TOKEN=tab-a-token'
    state.adapterHandler = async (config) => {
        // Simulate another tab logging out and signing into a different account while the write was in flight.
        mod.clearAccessSession()
        mod.recordAccessSession(Date.now() + 900000)
        state.cookie = 'XSRF-TOKEN=tab-b-token'
        throw {
            config,
            response: { status: 403, data: { code: '403', msg: 'Invalid or missing CSRF token' } },
        }
    }

    await assert.rejects(() => mod.default({ method: 'post', url: '/java/post/create' }), /Session changed/)
    assert.equal(calls.adapter.length, 1)
})

test('failed CSRF bootstrap aborts write before reaching adapter', async () => {
    const { mod, calls, state } = await loadRequestModule()
    state.cookie = ''
    state.csrfBootstrapHandler = async () => {
        throw new Error('network down')
    }
    await assert.rejects(() => mod.default({ method: 'post', url: '/java/post/create' }), { code: 'CSRF_BOOTSTRAP_FAILED' })
    assert.equal(calls.adapter.length, 0)
})
