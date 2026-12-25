// ZIPs carry updates. Stapling the download-only DMG changes its bytes, so
// electron-builder must not generate update metadata for it before this hook.
module.exports = async function artifactBuildCompleted({ file, packager }) {
  if (!file?.endsWith(".dmg")) return
  const { execFileSync } = require("node:child_process")
  execFileSync("codesign", ["--verify", "--strict", file], { stdio: "inherit" })
  await packager.helper.notarizeIfProvided(file)
  const { verifyDesktopSignatures } = await import("./verify-desktop-signatures.mjs")
  verifyDesktopSignatures([file])
}
