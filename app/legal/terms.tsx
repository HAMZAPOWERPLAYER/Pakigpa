import React from 'react';
import { Screen } from '@/ui/components/Screen';
import { Header } from '@/ui/components/Header';
import { LegalContent } from '@/ui/components/LegalContent';
import { LEGAL_LAST_UPDATED, TERMS_OF_SERVICE_MD } from '@/legal/documents';

/** Terms & Conditions — in-app, scrollable, themed. */
export default function TermsScreen() {
  return (
    <Screen>
      <Header title="Terms & Conditions" subtitle={`Effective ${LEGAL_LAST_UPDATED}`} />
      <LegalContent document={TERMS_OF_SERVICE_MD} title="Terms & Conditions" />
    </Screen>
  );
}
