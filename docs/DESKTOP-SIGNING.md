# Desktop signing

Use a clean release directory per platform. Assign a new version when replacing a published binary. Never commit a signing key, password or API token.

## macOS

Install the Developer ID Application identity and private key in the build user's Keychain. Set APPLE_API_KEY to the absolute path to the App Store Connect .p8 file, APPLE_API_KEY_ID and APPLE_API_ISSUER in the ignored .env or CI. Alternatively supply APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD and APPLE_TEAM_ID.

Run `npm run release:desktop:ota:mac` on Apple Silicon. The wrapper requires code signing. Electron Builder notarizes and staples each app before archiving. The artifact hook separately notarizes and verifies the signed DMG. Only ZIPs are used for Mac updates because stapling changes the DMG after packaging. When upgrading Electron Builder, check that its Mac packager still exposes helper.notarizeIfProvided and test the hook on a signed build.

For Apple agreement errors, check the team and the account holder's agreement status. Check notarytool history before resubmitting. For a rejected submission, inspect notarytool log using its submission ID.

## Windows

Use a publicly trusted Authenticode identity. Configure the signing provider on a Windows runner or, for a provider that permits PFX signing, supply WIN_CSC_LINK and WIN_CSC_KEY_PASSWORD through a secret store. Apple credentials cannot sign Windows applications.

Run `npm run release:desktop:ota:win`. Verify the unpacked CourseCollab.exe and each NSIS installer with Get-AuthenticodeSignature. Check the publisher and timestamp. Test installation and updating on Windows before publishing. Cross-platform verification requires osslsigncode and a trusted CA store.

## Publication

Run `node --test scripts/desktop-signing.test.mjs`. Inspect the file lists with `npm run publish:desktop-ota -- --dry-run` and `npm run publish:desktop-downloads -- --dry-run`. Live runs verify the selected Mac and Windows packages before uploading. Linux AppImages and renderer-only updates are separate from these signature checks. Verify public hashes and update the download catalog only after successful uploads.
