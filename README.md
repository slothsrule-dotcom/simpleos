# SimpleOS 0.5.0 experimental
Windows-inspired home, compact browser tabs, custom wallpaper, basic SimpleOS Files and individual photo copying.

## Run
On Windows: `npm.cmd install --foreground-scripts` then `npm.cmd start`. Exit fullscreen with Alt+F4. To build installer: `npm.cmd run dist`.

## GitHub
Repository: https://github.com/slothsrule-dotcom/simpleos
Replace source files with this version, preserving `src/` and `.github/workflows/`. Never upload `node_modules` or `dist`. Run Actions > Build Windows installer > Run workflow to generate a test installer. For release updates, commit version changes and push a matching version tag such as `v0.5.0`. The tagged workflow attempts to publish the NSIS installer and update metadata. Test installed updates before distributing.

## Known limitations
SimpleOS Files is a basic folder viewer restricted to your Windows user profile. Double-clicking files opens their default Windows applications. No rename/delete/move features yet. The photo importer selects individual photos with a native Windows picker, copies without deleting originals, and renames collisions. Browser websites may not support embedded sign-in or popups. Custom wallpaper is stored locally (5 MB limit). Windows remains underneath. Startup at sign-in and update checks require installed builds. Code signing is not configured. Not ready for grandparents until tested on Windows.
