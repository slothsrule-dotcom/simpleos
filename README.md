# SimpleOS 0.4.0 - experimental

## Run locally
In PowerShell: `npm.cmd install --foreground-scripts` then `npm.cmd start`. Exit fullscreen with Alt+F4. To build installer: `npm.cmd run dist`. Only installed Windows builds support startup at login.

## Browser
SimpleOS Browser now has tabs, new/close/switch, address/search, back/forward/reload, bookmarks saved locally. Some third-party login flows and popups are blocked. Bookmarks are local to the Windows user. This is NOT a security-hardened replacement for a mature browser.

## GitHub setup (required before updates work)
1. Create a public GitHub repository called `simpleos` under your own account. No repository was created automatically.
2. Replace `REPLACE_WITH_GITHUB_USERNAME` in package.json with your exact GitHub username.
3. Commit and push these source files, including `.github/workflows/build-windows.yml`, but NOT node_modules or dist.
4. In GitHub Actions run `Build Windows installer` manually to test an installer.
5. After testing, bump version in package.json, commit, then push a new version tag (e.g. `v0.4.1`). The workflow builds/publishes a GitHub Release with NSIS installer and update metadata. Ensure Actions workflow has permission to write contents.
6. Install the NSIS installer (not npm start), then Settings > Check for updates. An update will download and ask before restarting to install.

## Safety and caveats
This source ZIP is NOT an installer and is NOT already connected to GitHub. Updates cannot be verified until a real repository and release exist. No signing certificate is configured; Windows may show warnings and update verification needs end-to-end testing. The installer/update path is untested here. Avoid deploying to grandparents until verified on your laptop.
Photo selection supports individual files or a folder, originals are not deleted. Gallery shows supported files in the Pictures folder. Windows remains underneath fullscreen SimpleOS.
