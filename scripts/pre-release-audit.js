/**
 * PakiGPA pre-release audit — run before every store build:
 *   node scripts/pre-release-audit.js
 * Checks dependency hygiene, type-suppression hygiene, config completeness
 * and asset validity. Exit code 0 = production gates green.
 */
const fs = require('fs');
const path = require('path');

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const app = JSON.parse(fs.readFileSync('app.json', 'utf8')).expo;
let failures = 0;
const fail = (msg) => { console.log('FAIL ' + msg); failures += 1; };
const pass = (msg) => console.log('  ok ' + msg);

// ---- 1. Every declared dependency must be imported somewhere ----
const srcFiles = [];
const walk = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(p)) srcFiles.push(p);
  }
};
walk('src');
walk('app');
const allSrc = srcFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

// Framework entries that are consumed implicitly by the Expo runtime.
const implicit = new Set([
  'expo', 'react', 'expo-router', 'expo-status-bar',
  'expo-font', 'expo-splash-screen', 'expo-constants',
  // Config-plugin-only runtime package that applies app.json
  // userInterfaceStyle/background settings on Android.
  'expo-system-ui',
]);

// Native peer dependencies of expo-router/react-navigation: they must be
// installed and version-pinned, but app code intentionally never imports
// their JS surface directly (the navigator consumes them natively).
const runtimePeers = new Set([
  'react-native-gesture-handler',
  'react-native-screens',
  'react-dom',
  // Expo Router's runtime (expo-router/build) requires expo-linking for
  // deep-link handling; app code never imports it directly. Removing it
  // breaks the router at runtime, so keep it declared and version-pinned.
  'expo-linking',
]);

// Build/babel-time peers: the source never imports them, but the bundler /
// babel plugin loads them at build time. If we don't allow-list them, the
// "unused dependency" check below rejects every release.
const buildPeers = new Set([
  // Reanimated 4 split the worklet runtime into a standalone package; only
  // the babel plugin (`react-native-worklets/plugin`) imports it.
  'react-native-worklets',
]);

for (const dep of Object.keys(pkg.dependencies)) {
  if (implicit.has(dep)) {
    pass(`framework runtime: ${dep}`);
    continue;
  }
  if (runtimePeers.has(dep)) {
    pass(`native peer (navigator-required): ${dep}`);
    continue;
  }
  if (buildPeers.has(dep)) {
    pass(`build peer (babel/metro): ${dep}`);
    continue;
  }
  const direct = new RegExp(`from ["']${dep.replace(/\//g, '\\/')}["'/]`);
  const subpath = new RegExp(`require\\(["']${dep.replace(/\//g, '\\/')}`);
  const scopedBase = dep.startsWith('@') ? `/${dep.split('/')[1]}/` : `/${dep}/`;
  const anyRef = allSrc.includes(dep) || allSrc.includes(scopedBase);
  if (!direct.test(allSrc) && !subpath.test(allSrc) && !anyRef) {
    fail(`unused dependency: ${dep}`);
  } else {
    pass(`dependency used: ${dep}`);
  }
}

// ---- 2. No type suppressions, no bare any declarations ----
if (/@ts-(ignore|expect-error|nocheck)/.test(allSrc)) {
  fail('type-suppression comment found');
} else {
  pass('no type suppressions');
}
// 'any' only counts in type positions — prose (legal docs) must not trip it.
const codeNoStrings = allSrc.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
if (/:\s*any\b|<any[,>]|\bas any\b|\bany\[\]/.test(codeNoStrings)) {
  fail('bare any in a type position');
} else {
  pass('no bare any');
}

// ---- 3. Config completeness ----
if (!app.icon || !fs.existsSync(app.icon)) fail('icon missing'); else pass('icon present');
// SDK 58 removed the legacy top-level `splash` config; the splash screen is
// configured through the expo-splash-screen config plugin.
const splashPlugin = (app.plugins || []).find(
  (plugin) => plugin === 'expo-splash-screen' || (Array.isArray(plugin) && plugin[0] === 'expo-splash-screen'),
);
const splashConfig = Array.isArray(splashPlugin) ? splashPlugin[1] : null;
const splashImage = splashConfig && splashConfig.image;
if (!splashPlugin || !splashImage || !fs.existsSync(splashImage)) fail('splash missing');
else pass('splash present');
if (!app.android || !app.android.package) fail('android package missing');
else pass(`package ${app.android.package}`);
if (!app.ios || !app.ios.bundleIdentifier) fail('ios bundle id missing');
else pass(`bundle ${app.ios.bundleIdentifier}`);
if (!app.android || app.android.permissions === undefined) fail('android permissions not declared');
else pass(`android permissions: [${app.android.permissions.join(', ')}]`);

// ---- 4. Asset PNG validity ----
const assets = [app.icon, splashImage, app.android && app.android.adaptiveIcon && app.android.adaptiveIcon.foregroundImage];
for (const a of assets.filter(Boolean)) {
  const d = fs.readFileSync(a);
  if (d.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') fail(`invalid PNG: ${a}`);
}
pass('asset PNG signatures valid');

console.log(
  failures === 0
    ? '\nAUDIT PASSED — production gates green'
    : `\nAUDIT FAILED — ${failures} issue(s)`,
);
process.exit(failures === 0 ? 0 : 1);
