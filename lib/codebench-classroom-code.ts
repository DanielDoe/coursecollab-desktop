import { isAnyCodebenchBoilerplate } from "@/lib/codebench-languages"

export function isBareClassroomTemplate(source: string): boolean {
  if (isAnyCodebenchBoilerplate(source)) return true
  const stripped = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/^\s*%.*$/gm, "")
    .trim()
  return (
    !stripped ||
    /^(?:#include\s*<iostream>\s*)?(?:using\s+namespace\s+std;\s*)?int\s+main\s*\(\s*\)\s*\{\s*(?:return\s+0;\s*)?\}$/i.test(
      stripped,
    )
  )
}
