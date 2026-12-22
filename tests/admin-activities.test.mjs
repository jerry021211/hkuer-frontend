import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

const source = await readFile(new URL('../src/views/admin/components/activityAdmin.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
})
const { draftFor, draftPayload, validateDraft, hkTime } = await import('data:text/javascript,' + encodeURIComponent(outputText))
const activity = {
    title: '校园讲座', organizer: '学生会', location: '本部', description: '讲座介绍', category: '讲座',
    status: 'PUBLISHED', eligibility: 'HKU', capacity: 120, version: 6, confirmedCount: 55,
    opensAt: '2026-12-31T17:30:00.000Z', closesAt: '2027-01-02T00:30:00.000Z',
    startsAt: '2027-01-02T08:30:00+08:00', endsAt: '2027-01-02T02:30:12.073Z'
}

test('administrators see Hong Kong time across a year boundary, preserving locked instants on edit', () => {
    const form = draftFor(activity)
    assert.equal(hkTime(activity.opensAt), '2027-01-01 01:30')
    assert.equal(form.startsAt, '2027-01-02T08:30')
    assert.equal(form.endsAt, '2027-01-02T10:30:12.073')
    const payload = draftPayload(form)
    for (const key of ['opensAt', 'closesAt', 'startsAt', 'endsAt']) {
        assert.ok(payload[key].endsWith('+08:00'))
        assert.equal(Date.parse(payload[key]), Date.parse(activity[key]))
    }
})

test('new drafts default to verified accounts and validate quota and half-open signup window', () => {
    assert.equal(draftFor().eligibility, 'HKU')
    const form = draftFor(activity)
    assert.equal(validateDraft(form), '') // Signup can close exactly when the event starts.
    for (const invalid of [
        { opensAt: form.closesAt }, { closesAt: form.endsAt }, { endsAt: form.startsAt },
        { startsAt: '' }, { capacity: 0 }, { capacity: 1.1 }, { capacity: 10001 }, { organizer: '   ' }
    ]) assert.ok(validateDraft({ ...form, ...invalid }))
})

test('only title and description are mutable on a published activity', () => {
    const form = draftFor(activity)
    const changed = {
        ...form, title: ' 新讲座 ', description: '新介绍', eligibility: 'LOGIN', capacity: 300,
        organizer: '其他社团', category: '文娱', location: '新地点', startsAt: '2028-01-02T08:30'
    }
    assert.deepEqual(draftPayload(changed, activity), { ...draftPayload(form), title: '新讲座', description: '新介绍' })
    assert.equal(draftPayload(changed, { ...activity, status: 'DRAFT' }).capacity, 300)
})
