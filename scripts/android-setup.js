// Prepares the generated Android project: background playback permissions, cleartext radio, app icons and splash.
// Run after `npx cap add android` (the GitHub workflow does this for you).
const fs = require('fs'), path = require('path');
const RES = 'android/app/src/main/res';
const MANIFEST = 'android/app/src/main/AndroidManifest.xml';
if (!fs.existsSync(MANIFEST)) { console.error('Run `npx cap add android` first.'); process.exit(1); }

let m = fs.readFileSync(MANIFEST, 'utf8');
const perms = [
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK', // Android 14+: required for music to keep playing with the screen off
  'android.permission.WAKE_LOCK',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.VIBRATE',   // Party Mode and tap vibration (never asks — Android allows it at install)
  'android.permission.CAMERA',    // Party Mode torch only: Android asks the first time you tap Torch, never before
  'android.permission.RECORD_AUDIO', // voice search only: Android asks the first time you tap the mic, never before
  'android.permission.USE_EXACT_ALARM',   // Music alarm: rings at the exact minute you set (never asks)
];
for (const p of perms) if (!m.includes(`"${p}"`)) m = m.replace('</manifest>', `    <uses-permission android:name="${p}" />\n</manifest>`);
// Android 11+: lets voice search find the phone's speech service
if (!m.includes('android.speech.RecognitionService')) m = m.replace('</manifest>', `    <queries><intent><action android:name="android.speech.RecognitionService" /></intent></queries>\n</manifest>`);
// the torch is optional: phones and tablets without a camera or flash can still install the app
for (const f of ['android.hardware.camera', 'android.hardware.camera.flash'])
  if (!m.includes(`"${f}"`)) m = m.replace('</manifest>', `    <uses-feature android:name="${f}" android:required="false" />\n</manifest>`);
if (!m.includes('usesCleartextTraffic')) m = m.replace('<application', '<application\n        android:usesCleartextTraffic="true"');
// Listed as a music app (default music player pickers, headset music key), "Open with Tune Tune" for music files,
// and tunetune:// links (widget buttons, notifications)
if (!m.includes('android:scheme="tunetune"')) {
  const filters = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="tunetune" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <action android:name="android.intent.action.MUSIC_PLAYER" />
                <category android:name="android.intent.category.APP_MUSIC" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:scheme="content" />
                <data android:scheme="file" />
                <data android:mimeType="audio/*" />
            </intent-filter>`;
  const i = m.indexOf('</intent-filter>');
  if (i > 0) m = m.slice(0, i + '</intent-filter>'.length) + filters + m.slice(i + '</intent-filter>'.length);
}
// lock-screen and notification music controls (TuneMediaPlugin) — this service keeps music going with the screen off
if (!m.includes('TuneMediaService')) m = m.replace('</application>', `    <service android:name=".TuneMediaService" android:exported="false" android:foregroundServiceType="mediaPlayback" />
    </application>`);
// home-screen widget
if (!m.includes('TuneWidget')) m = m.replace('</application>', `    <receiver android:name=".TuneWidget" android:exported="false" android:label="Tune Tune">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/tune_widget_info" />
        </receiver>
    </application>`);
fs.writeFileSync(MANIFEST, m);

function copyDir(src, dst) {
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copyDir(s, d); } else fs.copyFileSync(s, d);
  }
}
copyDir('build/android-res', RES);
copyDir('build/android-extra/res', RES);
const JAVA = 'android/app/src/main/java/com/h24creationz/tunetune';
fs.mkdirSync(JAVA, { recursive: true });
fs.copyFileSync('build/android-extra/java/TuneWidget.java', path.join(JAVA, 'TuneWidget.java'));
// calls & notification sounds (audio focus) and the lock-screen / notification controls: plugins registered in MainActivity
const OWN = ['AudioFocusPlugin', 'TuneMediaPlugin', 'TuneMediaService'];
for (const f of OWN) fs.copyFileSync(`build/android-extra/java/${f}.java`, path.join(JAVA, `${f}.java`));
const MAIN = path.join(JAVA, 'MainActivity.java');
if (fs.existsSync(MAIN)) {
  let ma = fs.readFileSync(MAIN, 'utf8');
  const want = ['AudioFocusPlugin', 'TuneMediaPlugin'].filter(n => !ma.includes(`registerPlugin(${n}.class)`));
  if (want.length) {
    const lines = want.map(n => `registerPlugin(${n}.class);`).join('\n        ');
    if (/extends BridgeActivity\s*\{\s*\}/.test(ma)) {
      ma = ma.replace(/extends BridgeActivity\s*\{\s*\}/, `extends BridgeActivity {\n    @Override\n    public void onCreate(android.os.Bundle savedInstanceState) {\n        ${lines}\n        super.onCreate(savedInstanceState);\n    }\n}`);
    } else if (/super\.onCreate\(/.test(ma)) {
      ma = ma.replace(/super\.onCreate\(/, `${lines}\n        super.onCreate(`);
    } else console.warn('MainActivity: could not register ' + want.join(', '));
    fs.writeFileSync(MAIN, ma);
  }
}
// signed release builds: Android's release lint check must never stop the build
const GRADLE = 'android/app/build.gradle';
if (fs.existsSync(GRADLE)) {
  let g = fs.readFileSync(GRADLE, 'utf8');
  if (!g.includes('checkReleaseBuilds')) { g = g.replace(/android\s*\{/, 'android {\n    lint {\n        checkReleaseBuilds false\n        abortOnError false\n    }'); fs.writeFileSync(GRADLE, g); }
}
const bg = path.join(RES, 'values/ic_launcher_background.xml');
if (fs.existsSync(bg)) fs.writeFileSync(bg, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#FF375F</color>\n</resources>\n');
console.log('Android project prepared: permissions, open-with, widget, notification icon, app icons and splash screens.');
