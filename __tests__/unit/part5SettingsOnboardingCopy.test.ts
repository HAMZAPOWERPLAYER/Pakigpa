/** @jest-environment node */
/**
 * Part 5 (Agent D) — Settings, Onboarding, Support and Legal copy/behavior
 * guards.
 *
 * These are source-level, node-only checks: the screens depend on React
 * Native and Expo modules that are not rendered here. They protect the
 * legal-copy correction (no absolute "no ads" framing while Unity Ads is
 * planned), the onboarding legal gate / skip contract, the backup success
 * gating and the support contact constants.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function readSource(relativePath: string): string {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

const settingsSrc = readSource('app/(tabs)/settings.tsx');
const onboardingSrc = readSource('app/onboarding.tsx');
const supportSrc = readSource('app/support.tsx');
const termsRouteSrc = readSource('app/legal/terms.tsx');
const privacyRouteSrc = readSource('app/legal/privacy.tsx');
const legalDocumentsSrc = readSource('src/legal/documents.ts');
const legalContentSrc = readSource('src/ui/components/LegalContent.tsx');

const allOwnedSource = [
  settingsSrc,
  onboardingSrc,
  supportSrc,
  termsRouteSrc,
  privacyRouteSrc,
  legalDocumentsSrc,
  legalContentSrc,
].join('\n');

describe('Part 5 legal/advertising copy', () => {
  it('does not contain absolute no-ads or zero-third-party-advertising claims', () => {
    // Outdated framing that conflicts with planned Unity Ads support.
    expect(allOwnedSource).not.toMatch(/zero third-party advertising/i);
    expect(allOwnedSource).not.toMatch(/no third-party advertising/i);
    expect(allOwnedSource).not.toMatch(/displays no advertisements/i);
    expect(allOwnedSource).not.toMatch(/no ads forever/i);
  });

  it('states the current build ships without an advertising SDK and discloses future Unity Ads', () => {
    expect(legalDocumentsSrc).toMatch(/no advertising SDK/i);
    expect(legalDocumentsSrc).toMatch(/Unity Ads/);
    // Ad wording was materially revised, so the effective date moves.
    expect(legalDocumentsSrc).toContain('1 January 2027');
  });

  it('preserves the required legal document sections', () => {
    for (const heading of [
      'Local-First',
      'Data Deletion',
      'Permissions',
      "Children's Privacy",
      'Contact',
      'Advertising',
    ]) {
      expect(legalDocumentsSrc).toContain(heading);
    }
  });

  it('wires both legal routes to the shared LegalContent renderer', () => {
    expect(termsRouteSrc).toContain('TERMS_OF_SERVICE_MD');
    expect(privacyRouteSrc).toContain('PRIVACY_POLICY_MD');
    expect(legalContentSrc).toContain('<Markdown');
    expect(legalContentSrc).toContain('onLinkPress');
  });
});

describe('Part 5 onboarding contract', () => {
  it('keeps the four-step flow, scale selection and optional degree setup', () => {
    expect(onboardingSrc).toContain('TOTAL_STEPS = 4');
    expect(onboardingSrc).toContain('BUILTIN_SCALES');
    expect(onboardingSrc).toContain('setScaleId');
    expect(onboardingSrc).toContain('setDegreeName');
  });

  it('preserves completeOnboarding arguments for setup and skip paths', () => {
    expect(onboardingSrc).toContain('completeOnboarding(');
    // Full setup records the optional degree and the legal acknowledgment.
    expect(onboardingSrc).toContain('withSetup ? degreeName : null');
    expect(onboardingSrc).toContain('withSetup && acknowledged');
    // Skip must never record legal acceptance.
    expect(onboardingSrc).toMatch(/finish\(false\)/);
    expect(onboardingSrc).toContain('Skip setup and start with defaults');
  });

  it('keeps the legal acknowledgment gate and legal route links', () => {
    expect(onboardingSrc).toMatch(/!acknowledged\s*\|\|\s*finishing/);
    expect(onboardingSrc).toContain('I have read and accept the Terms and Privacy Policy');
    expect(onboardingSrc).toContain("'/legal/terms'");
    expect(onboardingSrc).toContain("'/legal/privacy'");
  });

  it('replaces the router with the tabs after completion', () => {
    expect(onboardingSrc).toMatch(/router\.replace\(['"]\/\(tabs\)['"]\)/);
  });
});

describe('Part 5 settings backup/restore and data contract', () => {
  it('preserves the backup export pipeline and timestamp update', () => {
    expect(settingsSrc).toContain('shareBackupJson(app.buildBackup())');
    expect(settingsSrc).toContain('lastBackupAt');
  });

  it('preserves validation, normalization and applyBackup restore pipeline', () => {
    expect(settingsSrc).toContain('backupPayloadSchema.safeParse');
    expect(settingsSrc).toContain('normalizeBackupPayload');
    expect(settingsSrc).toContain('app.applyBackup(normalized)');
  });

  it('only reports restore success when the Result succeeded', () => {
    expect(settingsSrc).toMatch(/if \(!applied\.success\)/);
    // The settings-persistence warning path must survive the redesign.
    expect(settingsSrc).toContain('settingsPersisted');
  });

  it('preserves safety backup, safety restore and clear-all-data handlers', () => {
    expect(settingsSrc).toContain('app.hasSafetyBackup()');
    expect(settingsSrc).toContain('app.restoreSafetyBackup()');
    expect(settingsSrc).toContain('app.clearAllData()');
    expect(settingsSrc).toContain('Restore previous data');
    expect(settingsSrc).toContain('Clear all data');
    expect(settingsSrc).toContain('Danger Zone');
  });

  it('preserves theme preference and haptics settings writes', () => {
    expect(settingsSrc).toContain('themePreference');
    expect(settingsSrc).toContain('hapticsEnabled');
    expect(settingsSrc).toContain('app.setSettings');
  });

  it('organizes settings into the required groups in order', () => {
    const markers = [
      'title="Appearance"',
      'title="Academic"',
      'title="Backup & Restore"',
      'title="Support"',
      'title="About"',
      'Danger Zone',
    ];
    const positions = markers.map((marker) => settingsSrc.indexOf(marker));
    positions.forEach((position) => {
      expect(position).toBeGreaterThan(-1);
    });
    for (let i = 1; i < positions.length; i += 1) {
      const current = positions[i];
      const previous = positions[i - 1];
      if (current === undefined || previous === undefined) {
        throw new Error('Missing settings group marker position');
      }
      expect(current).toBeGreaterThan(previous);
    }
  });

  it('keeps the key error and invalid-file alerts', () => {
    expect(settingsSrc).toContain('Backup failed');
    expect(settingsSrc).toContain('Invalid backup');
    expect(settingsSrc).toContain('Restore failed');
    expect(settingsSrc).toContain('Clear failed');
  });
});

describe('Part 5 support contacts and external actions', () => {
  it('preserves email, phone and Play Store constants in settings and support', () => {
    for (const source of [settingsSrc, supportSrc]) {
      expect(source).toContain('hamzapowerplayer.global@gmail.com');
      expect(source).toContain('+923129584661');
      expect(source).toContain('com.hamzapowerplayer.pakigpa');
    }
    // Human-readable phone formatting is shown as well.
    expect(settingsSrc).toContain('+92 312 9584661');
    expect(supportSrc).toContain('+92 312 9584661');
  });

  it('preserves mailto/tel schemes and share text', () => {
    expect(settingsSrc).toContain('mailto:');
    expect(settingsSrc).toContain('tel:');
    expect(supportSrc).toContain('mailto:');
    expect(supportSrc).toContain('tel:');
    expect(supportSrc).toContain('shareText(');
  });

  it('keeps the fallback alerts when external apps cannot be opened', () => {
    expect(supportSrc).toContain('No email app is available on this device.');
    expect(supportSrc).toContain('No phone app is available on this device.');
    expect(supportSrc).toContain('Play Store listing could not be opened on this device.');
  });
});
