/** @jest-environment node */
import fs from 'node:fs';
import path from 'node:path';

/**
 * Regression guards for the SDK 54 → SDK 58 jump. These checks protect the
 * config migrations, dependency alignment and removed-API fixes that are easy
 * to accidentally undo while editing app.json/package.json/tsconfig.json.
 */

const root = process.cwd();

function readJson<T>(relativePath: string): T {
  return JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8')) as T;
}

interface PackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

type PluginEntry = string | [string, Record<string, unknown>];

interface AppJson {
  expo: {
    name: string;
    slug: string;
    version: string;
    owner?: string;
    splash?: unknown;
    plugins?: PluginEntry[];
    ios: { bundleIdentifier: string };
    android: {
      package: string;
      versionCode: number;
      permissions?: string[];
      edgeToEdgeEnabled?: boolean;
    };
    extra?: { eas?: { projectId?: string } };
  };
}

interface TsConfig {
  compilerOptions: {
    strict?: boolean;
    baseUrl?: string;
    types?: string[];
    paths?: Record<string, string[]>;
  };
}

interface ExpoSplashPluginConfig {
  image?: string;
  imageWidth?: number;
  resizeMode?: string;
  backgroundColor?: string;
}

function version(numbers: string): { major: number; minor: number } {
  const match = numbers.match(/(\d+)\.(\d+)/);
  if (!match) throw new Error(`Unparseable version range: ${numbers}`);
  return { major: Number(match[1]), minor: Number(match[2]) };
}

function majorOf(range: string): number {
  return version(range).major;
}

function collectSourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...collectSourceFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
  }
  return files;
}

describe('Expo SDK 58 upgrade compatibility', () => {
  const pkg = readJson<PackageJson>('package.json');
  const app = readJson<AppJson>('app.json').expo;
  const tsconfig = readJson<TsConfig>('tsconfig.json');
  const deps = pkg.dependencies ?? {};
  const devDeps = pkg.devDependencies ?? {};

  it('uses the expo-splash-screen plugin instead of removed SDK 55–58 app config', () => {
    expect(app.splash).toBeUndefined();
    expect(app.android.edgeToEdgeEnabled).toBeUndefined();

    const splashPlugin = (app.plugins ?? []).find(
      (plugin): plugin is [string, Record<string, unknown>] =>
        Array.isArray(plugin) && plugin[0] === 'expo-splash-screen',
    );
    expect(splashPlugin).toBeDefined();

    const config = splashPlugin?.[1] as ExpoSplashPluginConfig | undefined;
    expect(config).toBeDefined();
    expect(config?.image).toBe('./assets/images/splash-icon.png');
    expect(config?.imageWidth).toBe(200);
    expect(config?.resizeMode).toBe('contain');
    expect(config?.backgroundColor).toBe('#4F46E5');
    expect(fs.existsSync(path.join(root, config?.image ?? ''))).toBe(true);
    expect(fs.existsSync(path.join(root, 'node_modules/expo-splash-screen/app.plugin.js'))).toBe(true);
  });

  it('preserves app identity, EAS association and declared permissions', () => {
    expect(app.name).toBe('PakiGPA');
    expect(app.slug).toBe('pakigpa');
    expect(app.version).toBe('1.1.1');
    expect(app.android.package).toBe('com.hamzapowerplayer.pakigpa');
    expect(app.android.versionCode).toBe(3);
    expect(app.ios.bundleIdentifier).toBe('com.hamzapowerplayer.pakigpa');
    expect(app.android.permissions).toEqual([]);
    expect(app.owner).toBe('hamza3737');
    expect(app.extra?.eas?.projectId).toBe('0c76f049-ec12-4c13-a250-b35585f5b1f5');
  });

  it('pins every Expo and React Native package to the SDK 58 lines', () => {
    expect(majorOf(deps.expo ?? '')).toBe(58);
    for (const [name, range] of Object.entries(deps)) {
      if (name === 'expo' || name.startsWith('expo-')) {
        expect({ name, major: majorOf(range) }).toEqual({ name, major: 58 });
      }
    }
    expect(deps['expo-system-ui']).toBeDefined();
    expect(deps['expo-router']).toBeDefined();

    expect(version(deps.react ?? '')).toEqual({ major: 19, minor: 3 });
    expect(deps['react-native']?.startsWith('0.88.')).toBe(true);
    expect(version(deps['react-native-gesture-handler'] ?? '').major).toBe(3);
    expect(version(deps['react-native-reanimated'] ?? '')).toEqual({ major: 4, minor: 7 });
    expect(version(deps['react-native-worklets'] ?? '')).toEqual({ major: 0, minor: 13 });
    expect(version(deps['react-native-safe-area-context'] ?? '')).toEqual({ major: 5, minor: 11 });
    expect(version(deps['react-native-screens'] ?? '')).toEqual({ major: 4, minor: 31 });
    expect(version(deps['react-native-svg'] ?? '')).toEqual({ major: 15, minor: 16 });
    expect(deps['react-native-markdown-display']).toBe('7.0.2');

    expect(majorOf(devDeps['@expo/cli'] ?? '')).toBe(58);
    expect(devDeps['@react-native/jest-preset']?.startsWith('^0.88.')).toBe(true);
    expect(majorOf(devDeps['babel-preset-expo'] ?? '')).toBe(58);
    expect(majorOf(devDeps['jest-expo'] ?? '')).toBe(58);
    expect(version(devDeps.jest ?? '')).toEqual({ major: 30, minor: 5 });
    expect(version(devDeps.typescript ?? '')).toEqual({ major: 6, minor: 0 });
    expect(version(devDeps['@types/react'] ?? '')).toEqual({ major: 19, minor: 3 });
    expect(majorOf(devDeps['@types/jest'] ?? '')).toBe(30);
  });

  it('uses a TypeScript 6-compatible tsconfig without deprecated baseUrl', () => {
    expect(tsconfig.compilerOptions.strict).toBe(true);
    expect(tsconfig.compilerOptions.baseUrl).toBeUndefined();
    expect(tsconfig.compilerOptions.types).toEqual(['jest', 'node']);
    expect(tsconfig.compilerOptions.paths?.['@/*']).toEqual(['./src/*']);
  });

  it('does not reference APIs removed by React Native 0.87/0.88', () => {
    const files = [...collectSourceFiles(path.join(root, 'src')), ...collectSourceFiles(path.join(root, 'app'))];
    expect(files.length).toBeGreaterThan(0);
    const allSrc = files.map((file) => fs.readFileSync(file, 'utf8')).join('\n');

    expect(allSrc).not.toContain('StyleSheet.absoluteFillObject');
    expect(allSrc).not.toContain('react-native/Libraries/');
    expect(allSrc).not.toContain('InteractionManager');
    expect(allSrc).not.toContain('NativeMethods');
    expect(allSrc).not.toContain('ImageBackground');
  });
});
