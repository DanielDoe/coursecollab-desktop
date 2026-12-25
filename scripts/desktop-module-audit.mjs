// Run after vite build --manifest. Static asset check, independent of login and live data.
import {readFileSync, readdirSync, statSync} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import ts from 'typescript'
const dir = process.argv[2] ?? 'dist'
const manifest = JSON.parse(readFileSync(join(dir,'.vite/manifest.json'),'utf8'))
const paths = readdirSync('app',{recursive:true}).map(f=>'app/'+f.replaceAll('\\','/'))
const glob = pattern => Object.fromEntries(paths.filter(k => k.endsWith(pattern.split('*').at(-1)))
  .map(k => ['../../'+k,async()=>k]))
const source = readFileSync('src/router/page-resolver.ts','utf8').replaceAll('import.meta.glob','glob')
const api = {}
new Function('exports','glob',ts.transpileModule(source,{compilerOptions:{
  target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS
}}).outputText)(api,glob)
const sizes = new Map()
for (const chunk of Object.values(manifest)) {
  for (const file of [chunk.file,...chunk.css??[],...chunk.assets??[]]) {
    if (!sizes.has(file)) sizes.set(file,statSync(join(dir,file)).size)
    assert.ok(sizes.get(file)>0,file)
  }
  for (const id of [...chunk.imports??[],...chunk.dynamicImports??[]]) assert.ok(manifest[id],id)
}
function collect(id, files, seen=new Set()) {
  if (seen.has(id)) return
  seen.add(id)
  const chunk=manifest[id]
  assert.ok(chunk,id)
  files.add(chunk.file)
  for (const css of chunk.css??[]) files.add(css)
  for (const dep of chunk.imports??[]) collect(dep,files,seen)
}
const base=new Set()
collect('index.html',base)
console.log('Page source,Resolved module,Page and layout JS/CSS files beyond startup,Uncompressed KiB beyond startup,Asset check,Interaction coverage')
let count=0
for (const key of paths.filter(k=>k.endsWith('/page.tsx')).sort()) {
  const url=key.slice(3,-9).replace(/\[[^/]+\]/g,'535').replace('/instructor/dashboard-v2','/faculty/dashboard')
  const page=api.resolvePageModule(url)
  if (!page && !url) continue
  assert.ok(page,key)
  const files=new Set()
  for (const path of [page,...api.resolveLayoutChain(url)]) collect(path.slice(6),files)
  const extra=[...files].filter(f=>!base.has(f))
  const kb=extra.reduce((sum,file)=>sum+sizes.get(file),0)/1024
  console.log([key,page.slice(6),extra.length,kb.toFixed(1),'Passed','Not exercised by asset audit'].join(','))
  count++
}
console.error(count,'routes,',sizes.size,'assets verified')
