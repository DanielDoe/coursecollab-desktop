import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

function verifyMac(file, diskImage) {
  const run = (command, ...args) => execFileSync(command, args, { stdio: "inherit" })
  run("codesign", "--verify", "--deep", "--strict", "-R",
    '=anchor apple generic and certificate leaf[subject.OU] = "5S94RUARQ4"', file)
  run("xcrun", "stapler", "validate", file)
  if (diskImage) run("spctl", "-a", "-t", "open", "--context", "context:primary-signature", "-vv", file)
  else run("spctl", "-a", "-t", "execute", "-vv", file)
}

export function verifyDesktopSignatures(files) {
  for (const file of files) {
    if (/\.exe$/i.test(file)) {
      if (process.platform === "win32") {
        execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
          "$s = Get-AuthenticodeSignature -LiteralPath $env:CC_VERIFY_FILE; if ($s.Status -ne 'Valid') { throw 'Invalid Windows signature' }"],
          { env: { ...process.env, CC_VERIFY_FILE: file }, stdio: "inherit" })
      } else {
        execFileSync("osslsigncode", ["verify", "-in", file], { stdio: "inherit" })
      }
    } else if (/\.dmg$/i.test(file)) {
      verifyMac(file, true)
    } else if (/\.zip$/i.test(file)) {
      const dir = mkdtempSync(join(tmpdir(), "coursecollab-verify-"))
      try {
        if (/-win(?:-|\.)/i.test(file)) {
          if (process.platform === "win32") {
            execFileSync("tar.exe", ["-xf", file, "-C", dir, "CourseCollab.exe"])
          } else {
            execFileSync("unzip", ["-q", file, "CourseCollab.exe", "-d", dir])
          }
          verifyDesktopSignatures([join(dir, "CourseCollab.exe")])
        } else {
          execFileSync("ditto", ["-x", "-k", file, dir])
          verifyMac(join(dir, "CourseCollab.app"), false)
        }
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    }
  }
}
