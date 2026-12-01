# Athar · أثر

My app store. It lists every app from my GitHub that has an `athar.json` file, installs them, updates them and can uninstall them.

## What's in here
- `www/index.html`: the Athar app
- `apps.json`: the app list. It's updated automatically every hour by "Update app list". Don't edit it by hand.
- `scripts/`: the Android setup and the script that builds the app list
- `native/`: Athar's Android code (installing, uninstalling, notifications) and its icons
- `keystore/athar.keystore`: Athar's signing key. **Never delete or replace it**, or phones won't accept updates.

## Rules so updates always install without uninstalling
- Always update this same repository. Never delete it and create a new one (the build number would restart at 1).
- Keep `keystore/` as it is.

## Adding an app to Athar
In the app's own repository, add `athar.json`, `athar-icon.png` and the release step in its `build.yml`. It appears in Athar within the hour. To update the list right away: Actions → "Update app list" → Run workflow.
