import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { createRequire } from "node:module"
import { verifyDesktopSignatures } from "./verify-desktop-signatures.mjs"

const require = createRequire(import.meta.url)
const { build, scripts } = require("../package.json")
const hook = require("../" + build.artifactBuildCompleted)

test("all packaging commands use the signing wrapper", () => {
  for (const [name, command] of Object.entries(scripts)) {
    if (name.startsWith("build:desktop") || name === "release:desktop") {
      if (command.includes("rebuild-electron-native")) assert.match(command, /node scripts\/run-electron-builder.mjs/)
    }
  }
  assert.equal(build.win.signExecutable, true)
  assert.equal(build.mac.notarize, true)
  assert.equal(build.dmg.sign, true)
  assert.equal(build.dmg.writeUpdateInfo, false)
})
test("missing Apple key fails before packaging", () => {
  const result = spawnSync(process.execPath, ["scripts/run-electron-builder.mjs", "--mac", "--version"], {
    encoding: "utf8",
    env: { APPLE_API_KEY: "/nonexistent/key.p8", APPLE_API_KEY_ID: "test", APPLE_API_ISSUER: "test",
      APPLE_ID: " ", APPLE_APP_SPECIFIC_PASSWORD: " " },
  })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /APPLE_API_KEY must point/)
})
test("the DMG hook ignores other artifacts", async () => {
  for (const file of ["app.zip", "installer.exe", "installer.dmg.blockmap"]) await hook({ file })
})
test("unsigned or missing installers stop verification", () => {
  assert.throws(() => verifyDesktopSignatures(["missing.exe"]))
  assert.throws(() => verifyDesktopSignatures(["missing.dmg"]))
  verifyDesktopSignatures(["latest.yml", "app.zip.blockmap"])
})
