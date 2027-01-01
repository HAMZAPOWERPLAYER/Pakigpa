import React from 'react';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { LegalContent } from '@/ui/components/LegalContent';
import { LEGAL_LAST_UPDATED, PRIVACY_POLICY_MD } from '@/legal/documents';

/** Privacy Policy — in-app, scrollable, themed. */
export default function PrivacyScreen() {
  return (
    <Screen>
      <Header title="Privacy Policy" subtitle={`Effective ${LEGAL_LAST_UPDATED}`} />
      <LegalContent document={PRIVACY_POLICY_MD} title="Privacy Policy" />
    </Screen>
  );
}
