# Building the Tune Tune apps (free, on GitHub)

GitHub builds every app for you — nothing to install on your computer.

## 1. Add these files to your Tune Tune repo
Upload everything from the build kit, keeping the folders:
`package.json`, `capacitor.config.json`, `.gitignore`, `BUILD.md`,
`.github/workflows/build-apps.yml`, `desktop/`, `scripts/`, `build/`
(Folders starting with a dot: on github.com use **Add file → Upload files** and drag the whole `.github` folder.)

## Android signing key (one-time, keep it private)
Your APK is signed with a private key that lives only in **GitHub Secrets** — never in the repo.
1. Repo → **Settings → Secrets and variables → Actions → New repository secret**.
2. Add these four secrets (names exactly as written, values from your private key kit):
   | Name | Value |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | the whole contents of `ANDROID_KEYSTORE_BASE64.txt` |
   | `ANDROID_KEYSTORE_PASSWORD` | contents of `ANDROID_KEYSTORE_PASSWORD.txt` |
   | `ANDROID_KEY_ALIAS` | `tunetune` |
   | `ANDROID_KEY_PASSWORD` | contents of `ANDROID_KEY_PASSWORD.txt` |
3. Keep `tunetune-release.jks` and the password somewhere safe (a password manager or a private drive).
   **If you lose them, future APKs can't update over installed copies.**

Without these secrets the workflow still finishes, but builds a *test* APK and shows a warning.
Anyone who installed an older Tune Tune APK uninstalls it once, then installs the new one — after that, updates install over it as normal.

To make your own key instead (needs Java):
`keytool -genkeypair -keystore tunetune-release.jks -storetype PKCS12 -alias tunetune -keyalg RSA -keysize 4096 -validity 10000`
then `base64 -w0 tunetune-release.jks` (Mac: `base64 -i tunetune-release.jks`) for `ANDROID_KEYSTORE_BASE64`.

## 2. Run the build
Repo → **Actions** tab → **Build apps** → **Run workflow**. It takes about 15–25 minutes.
(Or create a tag like `v1.1.0` — the release is then named after it.)

## 3. Get the files
Repo → **Releases** → newest release. You'll find:

| Device | File |
|---|---|
| Android phones & tablets | `TuneTune-Android.apk` |
| Windows (Intel & AMD) | `TuneTune-Windows-Setup-x64.exe` (installer) · `TuneTune-Windows-Portable.exe` (no install) |
| Windows on ARM | `TuneTune-Windows-Setup-arm64.exe` |
| Mac (Apple silicon & Intel) | `TuneTune-Mac.dmg` · `TuneTune-Mac.zip` |
| Linux (Intel & AMD) | `TuneTune-Linux-x86_64.AppImage` · `TuneTune-Linux-amd64.deb` · `TuneTune-Linux-x64.tar.gz` |
| Linux on ARM | `TuneTune-Linux-arm64.AppImage` · `TuneTune-Linux-arm64.deb` |
| iPhone & iPad | website → Safari → Share → **Add to Home Screen** |

Permanent "latest" links for your product page:
`https://github.com/<you>/<repo>/releases/latest/download/TuneTune-Android.apk` (same pattern for every file).

## Good to know
- **Android:** first install asks to allow "Install unknown apps" once. Updates install over the old app (your private key in GitHub Secrets — see above).
- **Mac:** the app isn't signed with a paid Apple certificate. macOS 15 (Sequoia) and later no longer allow right-click → Open for this, so the first time:
  open Tune Tune → click **Done** on the warning → **System Settings → Privacy & Security** → scroll down → **Open Anyway** → enter your Mac password. You only do this once.
  If macOS ever says the app "is damaged", open Terminal and run `xattr -cr "/Applications/Tune Tune.app"`, then open it again.
- **Windows:** SmartScreen may say "unrecognised app" for new apps → **More info → Run anyway**.
- **Your music server:** add `tunetune-config.json` (or set `BUILT_IN_SERVER` in `app.js`) *before* building. Apps still use free sources first and only use your server when **My server** is switched on.
- **Default music player:** Windows (installer), Mac and Linux (.deb) register for music files; Settings → Playback → *Make Tune Tune your music player* walks you through it. Android lists Tune Tune as a music app — open a song in Files → Tune Tune → *Always*.
- **Home-screen widget (Android):** long-press the home screen → Widgets → Tune Tune (Resume, Favorites, Offline, Party).
- **Windows taskbar:** hover the Tune Tune icon for previous / play-pause / next buttons.
- **Reminders:** Settings → Playback → *Remind me when I'm away* (off, 3, 7 or 14 days; at most two nudges).
- Every app uses the same `app.js` / `styles.css` as the website, so website updates and app updates stay identical — just run the build again.
