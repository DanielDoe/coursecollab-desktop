import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rolldown } from 'rolldown'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const web = resolve(process.env.COURSECOLLAB_WEB || join(root, '../v0-coursecollabv3'))
const manifest = join(root, 'scripts/student-adaptations.json')
const entries = base => ['app/student', 'app/auth/student', 'app/auth/university', 'app/auth/welcome', 'app/faculty/login', 'app/faculty/select-course', 'app/admin/login', 'app/institution/login'].flatMap(dir =>
  readdirSync(join(base, dir), {recursive:true})
    .map(f => f.replaceAll('\\', '/'))
    .filter(f => /(^|\/)(page|layout|loading|error)\.tsx$/.test(f))
    .map(f => dir + '/' + f))
const input = entries(web).map(file => join(web, file))
input.push(...['components/theme-provider.tsx','components/appearance/AppearanceProvider.tsx','components/ui/toaster.tsx','components/ui/sonner.tsx'].map(f=>join(web,f)))
if (web === root) throw Error('Expected a separate CourseCollab web checkout')
const files = new Set(['app/globals.css','public/student-campus.svg','public/city-campus.svg'])
// Trace runtime imports including lazy panels, without executing the web application.
const graph = await rolldown({
  cwd: web, input, resolve: { alias: { '@': web } },
  external(id) { return !/^(?:@\/|\.|\/)/.test(id) },
  onLog(level, log, handler) {
    if (log.code === 'UNRESOLVED_IMPORT') throw Error(log.message)
    if (log.code !== 'INEFFECTIVE_DYNAMIC_IMPORT') handler(level, log)
  },
  plugins: [{ name: 'renderer-inventory',
    load(id) {
      if (/\.css$/.test(id)) return {code:'export default {}',moduleType:'js'}
    },
    moduleParsed({id}) {
      const file = relative(web, id).replaceAll('\\', '/')
      if (/^(app|components|lib|hooks|src|context|data|styles)\//.test(file)) files.add(file)
    },
  }],
})
try { await graph.generate({}) } finally { await graph.close() }
const exceptions = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : {}
const review = new Set(process.argv.slice(2))
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex')
let identical = 0
const pending = entries(root)
  .filter(file => file.endsWith('/page.tsx') && !existsSync(join(web, file)))
  .map(file => 'Desktop route missing from web: ' + file)
for (const file of new Set([...files, ...Object.keys(exceptions)])) {
  const a = join(web, file), b = join(root, file)
  if (!files.has(file) || !existsSync(a) || !existsSync(b)) {
    pending.push('Missing or removed: ' + file)
    continue
  }
  const pair = [hash(a),hash(b)]
  if (pair[0] === pair[1]) {
    identical++
    if (exceptions[file]) {
      if (review.delete(file)) delete exceptions[file]
      else pending.push('Remove obsolete adaptation: ' + file)
    }
  } else if (review.delete(file)) exceptions[file] = pair
  else if (String(exceptions[file]) !== String(pair)) pending.push('Review: ' + file)
}
if (review.size) throw Error('Unknown adaptation: ' + [...review].join(', '))
if (process.argv.length > 2) writeFileSync(manifest, JSON.stringify(exceptions,Object.keys(exceptions).sort(),2)+'\n')
console.log(identical, 'shared files match,', Object.keys(exceptions).length, 'desktop adaptations,', pending.length, 'to review')
if (pending.length) {
  console.error(pending.sort().join('\n'))
  process.exitCode = 1
}
