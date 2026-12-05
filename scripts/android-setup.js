// Prepares the generated android/ folder: Athar's native code, icons, permissions,
// fixed signing key and version number. Runs in GitHub Actions after "npx cap sync android".
const fs = require('fs');
const path = require('path');

const MAIN = 'android/app/src/main';
const JAVA = path.join(MAIN, 'java/com/athar/app');
const RES = path.join(MAIN, 'res');

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(src)) {
    const s = path.join(src, f), d = path.join(dst, f);
    if (fs.statSync(s).isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}

// 1. Native code (replaces the default MainActivity)
fs.mkdirSync(JAVA, { recursive: true });
for (const f of fs.readdirSync('native/java')) fs.copyFileSync(path.join('native/java', f), path.join(JAVA, f));

// 2. Resources: remove default splash images and launcher icons, then add Athar's
for (const dir of fs.readdirSync(RES)) {
  const full = path.join(RES, dir);
  if (!fs.statSync(full).isDirectory()) continue;
  for (const f of fs.readdirSync(full)) {
    if ((dir.startsWith('drawable') && /^splash\.(png|9\.png|jpg)$/.test(f)) ||
        (dir.startsWith('mipmap') && /^ic_launcher/.test(f))) {
      fs.unlinkSync(path.join(full, f));
    }
  }
}
copyDir('native/res', RES);

// 3. Permissions
const manPath = path.join(MAIN, 'AndroidManifest.xml');
let man = fs.readFileSync(manPath, 'utf8');
const perms = [
  'android.permission.REQUEST_INSTALL_PACKAGES',
  'android.permission.REQUEST_DELETE_PACKAGES',
  'android.permission.QUERY_ALL_PACKAGES',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
  'android.permission.INTERNET'
];
for (const p of perms) {
  if (!man.includes('"' + p + '"')) {
    man = man.replace(/<application/, `<uses-permission android:name="${p}" />\n    <application`);
  }
}
if (!man.includes('androidx.core.content.FileProvider')) {
  man = man.replace('</application>', `    <provider android:name="androidx.core.content.FileProvider" android:authorities="\${applicationId}.fileprovider" android:exported="false" android:grantUriPermissions="true">
            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/file_paths" />
        </provider>
    </application>`);
}
fs.writeFileSync(manPath, man);

// 4. Dark splash background and bars
const stylesPath = path.join(RES, 'values/styles.xml');
if (fs.existsSync(stylesPath)) {
  let st = fs.readFileSync(stylesPath, 'utf8');
  if (!st.includes('windowSplashScreenBackground')) {
    st = st.replace(/(<style name="AppTheme\.NoActionBarLaunch"[^>]*>)/, '$1\n        <item name="windowSplashScreenBackground">#082B30</item>');
  }
  if (!st.includes('android:statusBarColor')) {
    st = st.replace(/(<style name="AppTheme\.NoActionBar"[^>]*>)/, '$1\n        <item name="android:statusBarColor">#082B30</item>\n        <item name="android:navigationBarColor">#082B30</item>');
  }
  fs.writeFileSync(stylesPath, st);
}

// 5. Version number = GitHub build number (always goes up) + the same signing key every time
const gPath = 'android/app/build.gradle';
let g = fs.readFileSync(gPath, 'utf8');
g = g.replace(/versionCode\s+\d+/, 'versionCode((System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInteger())');
g = g.replace(/versionName\s+"[^"]*"/, 'versionName("1." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0"))');
if (!g.includes('signingConfigs.fixedKey')) {
  g += `
android {
    signingConfigs {
        fixedKey {
            storeFile file("../../keystore/athar.keystore")
            storePassword "android"
            keyAlias "athar"
            keyPassword "android"
        }
    }
    buildTypes {
        debug { signingConfig signingConfigs.fixedKey }
        release { signingConfig signingConfigs.fixedKey }
    }
}
dependencies {
    implementation "androidx.work:work-runtime:2.9.1"
}
`;
}
fs.writeFileSync(gPath, g);

console.log('Athar Android setup done. versionCode =', process.env.GITHUB_RUN_NUMBER || 1);
