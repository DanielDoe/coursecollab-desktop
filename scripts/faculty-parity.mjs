import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rolldown } from 'rolldown'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const web = resolve(process.env.COURSECOLLAB_WEB || join(root, '../v0-coursecollabv3'))
const manifest = join(root, 'scripts/faculty-adaptations.json')
const input = readdirSync(join(web, 'app/instructor'), { recursive: true })
  .filter(f => /(^|\/)(page|layout)\.tsx$/.test(f))
  .map(f => join(web, 'app/instructor', f))
if (!input.length || web === root) throw Error('Expected a separate CourseCollab web checkout')
const files = new Set(['app/globals.css','lib/flashcard-insights.ts','lib/projects/project-grade-policy.ts',
  'public/city-campus.svg', 'public/student-campus.svg', 'public/ecourses-connect/new-access-token-button.png',
  'public/ecourses-connect/new-access-token-dialog.png'])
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
      const file = relative(web, id)
      if (/^(app|components|lib|hooks|src|context|data|styles)\//.test(file)) files.add(file)
    },
  }],
})
try { await graph.generate({}) } finally { await graph.close() }
const exceptions = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : {}
const review = new Set(process.argv.slice(2))
const checkTypes = review.delete('--types')
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex')
let identical = 0
const pending = []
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
if (process.argv.length > (checkTypes ? 3 : 2)) writeFileSync(manifest, JSON.stringify(exceptions,Object.keys(exceptions).sort(),2)+'\n')
console.log(identical, 'shared files match,', Object.keys(exceptions).length, 'desktop adaptations,', pending.length, 'to review')
if (pending.length) {
  console.error(pending.sort().join('\n'))
  process.exitCode = 1
}

if (checkTypes && !pending.length) {
  const {default: ts} = await import('typescript')
  const config = ts.readConfigFile(join(root, 'tsconfig.app.json'), ts.sys.readFile)
  if (config.error) throw Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'))
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root)
  const program = ts.createProgram(parsed.fileNames, parsed.options)
  const diagnostics = [...parsed.errors, ...program.getOptionsDiagnostics(), ...program.getGlobalDiagnostics()]
  let count = 0
  for (const file of program.getSourceFiles()) {
    const id = relative(root, file.fileName)
    if (!files.has(id) && !id.startsWith('app/instructor/') && !id.startsWith('src/')) continue
    count++
    diagnostics.push(...program.getSyntacticDiagnostics(file), ...program.getSemanticDiagnostics(file))
  }
  if (!count) throw Error('No renderer files checked')
  if (diagnostics.length) {
    console.error(ts.formatDiagnostics(diagnostics, {
      getCanonicalFileName: name => name, getCurrentDirectory: () => root, getNewLine: () => '\n',
    }))
    process.exitCode = 1
  }
  console.log(count, 'renderer files checked,', diagnostics.length, 'diagnostics')
}
