import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

const require = createRequire(import.meta.url)
function compile(file, mocks = {}) {
  const exports = {}
  const code = ts.transpileModule(readFileSync(file,'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
  }).outputText
  new Function('exports','require',code)(exports, id => mocks[id] ?? require(id))
  return exports
}
const cache = compile('electron/renderer-cache.ts')
test('asset reads share work, evict by recency, respect byte and count limits and retry failures', async () => {
  let reads = 0
  const store = cache.createRendererCache(async key => {
    reads++
    if (key === 'fail') throw Error('missing')
    return Buffer.from(key)
  }, 2)
  const read = store.get('a')
  assert.equal(read,store.get('a'))
  await read
  for (const key of ['b','a','c','a','b','big','big']) await store.get(key)
  assert.equal(reads,6)
  for (let i=0;i<2;i++) await assert.rejects(store.get('fail'), /missing/)
  assert.equal(reads,8)
  const tiny = cache.createRendererCache(async () => Buffer.alloc(0))
  const first = await tiny.get('first')
  for (let i=0;i<256;i++) await tiny.get(String(i))
  assert.notEqual(await tiny.get('first'),first)
})
test('old renderer reads cannot populate or evict after a reset', async () => {
  const resolvers = []
  const store = cache.createRendererCache(() => new Promise(resolve => resolvers.push(resolve)))
  const old = store.get('file')
  store.clear()
  const fresh = store.get('file')
  resolvers[0](Buffer.from('old'))
  await old
  assert.equal(store.get('file'), fresh)
  resolvers[1](Buffer.from('new'))
  await fresh
  assert.equal(String(await store.get('file')), 'new')
})
test('packaged protocol reuses fingerprinted assets only, switches renderer and forwards API reads', async () => {
  let handler, reads = 0, api = 0
  const protocol = compile('electron/app-protocol.ts',{
    './renderer-cache': cache,
    'node:fs': {existsSync:()=>true},
    electron: {net:{fetch:async () => new Response(String(++api))}},
    'node:fs/promises': {readFile:async path => {
      if (path.includes('missing')) throw Object.assign(Error(),{code:'ENOENT'})
      return Buffer.from(path + ++reads)
    }}
  })
  protocol.registerAppProtocol({protocol:{isProtocolHandled:()=>false,handle:(_,fn)=>{handler=fn}}})
  protocol.setRendererOverrideRoot('/first')
  const get = path => handler(new Request('app://localhost/'+path))
  const url = 'assets/page-A1b2C3_d.js'
  const response = await get(url)
  assert.match(response.headers.get('cache-control'),/immutable/)
  assert.equal(await response.text(),await (await get(url)).text())
  for (const path of ['faculty/dashboard','assets/config.js','api/grades']) {
    const a = await get(path)
    assert.doesNotMatch(a.headers.get('cache-control') ?? '',/immutable/)
    assert.notEqual(await a.text(),await (await get(path)).text())
  }
  assert.equal(api,2)
  assert.equal((await get('assets/missing.js')).status,404)
  protocol.setRendererOverrideRoot('/second')
  assert.match(await (await get(url)).text(),/second/)
})
test('invalid response bodies cannot become cached empty dashboards',async () => {
  const {readJson} = compile('lib/data/fetch-json.ts')
  await assert.rejects(readJson(new Response('<html>Login</html>')), /JSON/)
  await assert.rejects(readJson(new Response('',{status:403})), /403/)
  assert.deepEqual(await readJson(new Response(null,{status:204})),{})
  assert.deepEqual(await readJson(Response.json({count:0})),{count:0})
})

test('timeline labels have at least 4.5:1 contrast with their white foreground', () => {
  const {contrastRatio} = compile('lib/appearance/student-contrast.ts')
  const source = readFileSync('components/student/dashboard-v2/SemesterTimelineSchedule.tsx','utf8')
  const accents = source.split('const TYPE_ACCENT:')[1].split('}')[0].match(/#[0-9a-f]{6}/gi)
  assert.ok(accents.length >= 7)
  for (const accent of accents) assert.ok(contrastRatio(accent, '#ffffff') >= 4.5, accent)
})

test('route warming respects hidden, offline and data saver states and handles anchors', () => {
  const {prefetchRouteData, isPrefetchableHref} = compile('lib/data/prefetch.ts', {
    '@/lib/data/query-keys': {queryKeys:{student:{notes:()=>['notes'],courseNotes:()=>['courseNotes']}}},
    '@/lib/data/scope': {readClientScope:()=>({role:'student'})},
    '@/lib/data/resources/faculty-reads': {},
    '@/lib/data/resources/student-reads': {},
    '@/lib/data/cache-times': {},
  })
  const calls = []
  const client = {prefetchQuery: opts => calls.push(opts.queryKey)}
  const path = '/student/dashboard-v2/notes#bookmarks'
  assert.ok(isPrefetchableHref(path))
  const original = Object.getOwnPropertyDescriptor(globalThis,'navigator')
  try {
    globalThis.document = {hidden:true}
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:true,connection:{}}})
    prefetchRouteData(client,path)
    document.hidden = false
    navigator.onLine = false
    prefetchRouteData(client,path)
    navigator.onLine = true
    navigator.connection.saveData = true
    prefetchRouteData(client,path)
    assert.deepEqual(calls,[])
    navigator.connection.saveData = false
    prefetchRouteData(client,path)
    assert.deepEqual(calls,[['notes'],['courseNotes']])
  } finally {
    delete globalThis.document
    if (original) Object.defineProperty(globalThis,'navigator',original)
    else delete globalThis.navigator
  }
})

test('a hot update keeps the session context identity without sharing catalog values', () => {
  const source = readFileSync('components/session-catalog-provider.tsx','utf8')
  const code = ts.transpileModule(source.replaceAll('import.meta.hot', 'hot'), {
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX},
    fileName:'session-catalog-provider.tsx',
  }).outputText
  const evaluate = new Function('exports','require','hot',code)
  function context(hot) {
    const module = {}
    evaluate(module, id => id === 'react' ? {...require('react'),useContext:ctx=>ctx} : {}, hot)
    return module.useSessionCatalog()
  }
  const hot = {data:{}}
  const first = context(hot)
  assert.equal(context(hot),first)
  assert.notEqual(context({data:{}}),first)
  assert.notEqual(context(undefined),first)
})
