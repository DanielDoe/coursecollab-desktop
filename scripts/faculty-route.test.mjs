import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import ts from 'typescript'

const keys = readdirSync('app', { recursive: true })
  .map(f => f.replaceAll('\\', '/'))
  .filter(f => /\/(page|layout)\.tsx$/.test(f)).map(f => '../../app/' + f)
const calls = []
let fail = false
const glob = pattern => Object.fromEntries(keys.filter(k => k.endsWith(pattern.split('*').at(-1)))
  .map(k => [k, async () => { calls.push(k); if (fail) throw Error('offline'); return k }]))
// Replace Vite's build-time glob only. Exercise the actual resolver and loaders.
const source = readFileSync('src/router/page-resolver.ts', 'utf8').replaceAll('import.meta.glob', 'glob')
const code = ts.transpileModule(source, {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText
const api = {}
const navigator = {connection:{saveData:false}}
new Function('exports','glob','navigator',code)(api,glob,navigator)
const prefix = '../../app/instructor/dashboard-v2'
const pages = keys.filter(k => k.startsWith(prefix + '/') && k.endsWith('/page.tsx'))
test('resolve all ' + pages.length + ' instructor pages and layouts', () => {
  assert.ok(pages.length)
  for (const key of pages) {
    const url = key.replace(prefix,'/faculty/dashboard').replace('/page.tsx','').replace(/\[[^/]+\]/g,'535')
    const page = api.resolvePageModule(url)
    assert.ok(page, url)
    assert.ok(api.resolveLayoutChain(url).includes(prefix + '/layout.tsx'),url)
    if (api.resolveDesktopPathname(url) === url.replace('/faculty/dashboard','/instructor/dashboard-v2')) assert.equal(page,key)
  }
})
test('intent and navigation share one import, failures retry and save-data skips warming', async () => {
  const url = '/faculty/dashboard/settings'
  const key = api.resolvePageModule(url)
  assert.ok(key)
  navigator.connection.saveData = true
  api.prefetchPageModule(url)
  navigator.connection.saveData = false
  api.prefetchPageModule('//example.org')
  assert.equal(calls.length,0)
  fail = true
  api.prefetchPageModule(url+'?section=appearance')
  const pending = api.getPageLoader(key)()
  assert.equal(api.getPageLoader(key)(),pending)
  assert.equal(calls.filter(k => k === key).length,1)
  await assert.rejects(pending,/offline/)
  fail = false
  assert.equal(await api.getPageLoader(key)(),key)
})

test('cached faculty reads isolate roles, users, courses and sections and invalidate after edits', async () => {
  const {QueryClient} = await import('@tanstack/react-query')
  const keys = {}
  const compiled = ts.transpileModule(readFileSync('lib/data/query-keys.ts','utf8'), {
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},
  }).outputText
  new Function('exports',compiled)(keys)
  const client = new QueryClient()
  const scope = {role:'instructor',userId:'one',courseId:42,section:'a'}
  let reads = 0
  const load = change => client.fetchQuery({
    queryKey:keys.queryKeys.faculty.courseNotes({...scope,...change}),
    staleTime:60000,
    queryFn:async () => ++reads,
  })
  try {
    assert.deepEqual(await Promise.all([load(),load()]),[1,1])
    assert.equal(await load(),1)
    for (const change of [{userId:'two'},{role:'admin'},{section:'b'},{courseId:43}]) await load(change)
    assert.equal(await load({academicTermId:1}),6)
    assert.equal(await load({academicTermId:2}),7)
    assert.equal(await load({sessionId:2}),8)
    assert.equal(await load({academicTermId:1}),6)
    await client.invalidateQueries({queryKey:keys.queryKeys.scope(scope)})
    assert.equal(await load(),9)
    assert.equal(await load({section:'b'}),4)
  } finally { client.clear() }
})
