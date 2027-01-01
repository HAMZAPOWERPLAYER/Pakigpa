/**
 * PakiGPA legal documents, rendered in-app.
 * Last updated date is centralized here so both screens stay in sync.
 */

export const LEGAL_LAST_UPDATED = '1 January 2027';

export const TERMS_OF_SERVICE_MD = `
# Terms & Conditions

**Effective date:** ${LEGAL_LAST_UPDATED}

Welcome to PakiGPA ("the App"), provided by HAMZA POWERPLAYER ("we", "us", "our"). By downloading, installing, or using the App, you agree to these Terms & Conditions. If you do not agree, please do not use the App.

## 1. Acceptance of Terms

By accessing or using PakiGPA you confirm that you have read, understood, and accept these Terms & Conditions and our Privacy Policy. These terms apply to every user of the App, including users under the age of 18, who should use the App with the involvement of a parent or guardian where required by applicable law.

## 2. Nature of the Service — Estimates Only

PakiGPA is a calculator and record-keeping tool. All GPA and CGPA results shown in the App are **estimates computed from data you enter** and the grading scale you select.

- You are solely responsible for the accuracy of the courses, credit hours, grades, and marks you enter.
- You are responsible for selecting the grading scale that matches your institution and for verifying the result against your **official university transcript**.
- PakiGPA is not affiliated with, endorsed by, or certified by any university, the Higher Education Commission (HEC), or any other institution referenced in the App. University names and grading tables are provided for convenience only.

## 3. No Warranty for Academic or Financial Decisions

The App is provided **"as is" and "as available"** without warranties of any kind, express or implied, including but not limited to accuracy, fitness for a particular purpose, and non-infringement.

**We do not warrant that calculations are suitable for scholarship applications, admissions, employment, academic standing decisions, or any other consequential use. Always confirm your official GPA and CGPA with your university's official records before relying on them for any academic, scholarship, immigration, or employment decision.** To the maximum extent permitted by law, we accept no liability for any loss or damage arising from decisions made on the basis of App-generated results.

## 4. Data Storage — Local-First

PakiGPA does not require a user account, and we do not operate a backend server that stores your academic records. All programs, semesters, courses, grades, custom scales, and settings you enter are stored locally on your device. Your academic data leaves your device only when you choose to export or share it yourself (for example, exporting a transcript PDF or a JSON backup) or through your device's operating-system or platform backup if you have one enabled. You are responsible for your own backups (the App provides local backup and export tools). We cannot recover data you have deleted or lost, including data lost through uninstalling the App, device failure, or resetting your device.

Future versions of the App may display advertisements or use third-party services as described in our Privacy Policy. Those services do not receive your academic records from us; their data practices are explained in the Privacy Policy.

## 5. Premium Features and Purchases

No paid premium feature or subscription is offered in the current version. If a paid feature or subscription is introduced in a future version of the App, the following will apply:

- Purchases are processed by Google Play (or the Apple App Store), and billing is handled by that platform under its own terms.
- Refunds are subject to the **standard refund policy of Google Play / Apple**, not to any separate refund policy of ours. No partial refunds will be issued for partially used subscription periods.
- Premium features are licensed to you, non-transferably, for use on devices associated with your platform account.

The current version is free to use and contains no advertising SDK. Future Android versions may add banner advertisements served by third-party advertising partners such as Unity Ads, but only after the Privacy Policy and in-app disclosures are updated, as described in the Privacy Policy. Any advertising is separate from paid features and does not change the terms above.

## 6. Prohibited Use

You agree **not** to:

- Reverse engineer, decompile, or disassemble the App, except where such restriction is prohibited by applicable law.
- Redistribute, sublicense, rent, lease, or sell the App or any part of it.
- Modify the App or create derivative works based on it.
- Use the App for any unlawful purpose or in any way that could damage, disable, or impair the App.

## 7. Intellectual Property

The App, including its design, code, branding, and content, is owned by HAMZA POWERPLAYER and protected by applicable intellectual property laws. Grading-scale data describing third-party institutions' published conventions is factual information and remains the property of those institutions.

## 8. Termination

We may update, suspend, or discontinue the App (or any part of it) at any time. If you breach these Terms, your right to use the App ends immediately. Since your academic data is stored locally, deleting the App removes the App's local data from your device (subject to any device or operating-system backups you have enabled).

## 9. Limitation of Liability

To the maximum extent permitted by applicable law, HAMZA POWERPLAYER shall not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of data, profits, or academic opportunities, arising from or related to your use of the App.

## 10. Governing Law

These Terms are governed by and construed in accordance with the **laws of the Islamic Republic of Pakistan**, without regard to conflict-of-law principles. Any dispute arising from these Terms or your use of the App shall be subject to the exclusive jurisdiction of the courts of Pakistan.

## 11. Changes to These Terms

We may update these Terms from time to time. Material changes — including changes connected with the introduction of advertising or paid features — will be communicated through an in-app notice, and the "Effective date" above will be updated. Continued use of the App after changes are posted constitutes acceptance of the updated Terms.

## 12. Contact

Questions about these Terms can be sent to:

**HAMZA**  
Email: hamzapowerplayer.global@gmail.com  
Phone: +92 312 9584661
`.trim();

export const PRIVACY_POLICY_MD = `
# Privacy Policy

**Effective date:** ${LEGAL_LAST_UPDATED}

PakiGPA is a local-first GPA/CGPA calculator. This Privacy Policy explains what information the App handles, what is stored on your device, and how future ad-supported versions may involve third-party advertising partners. It applies to the current version and to future versions that display advertisements.

## 1. The Short Version

- **No account is required.** We do not operate a backend server that stores your academic records.
- **Your academic data is stored locally on your device.** Programs, semesters, courses, grades, credit hours, custom grading scales, and settings are kept in local storage on your device.
- **Your academic data leaves your device only when you choose.** This happens if you export or share a backup or transcript yourself, or through your device's operating-system or platform backup if you have one enabled.
- **The current build contains no advertising SDK and no usage analytics.** Future Android versions may add banner advertisements served by third-party advertising partners such as Unity Ads, and this Policy will be updated before that happens. If ads are added, those partners may collect limited device and ad-interaction data as described in Section 4.

## 2. Data Collection

- **Academic data (programs, semesters, courses, grades, credit hours, custom scales):** entered by you and stored locally on your device, in the App's local database. We do not receive this data. It leaves your device only if you explicitly export or share it yourself (for example, a transcript PDF or a JSON backup) or through your device's own backup if enabled.
- **Settings (theme, haptics, selected scale, onboarding state):** stored locally on your device.
- **Account and contact data:** The App has no login, no user accounts, and no email collection. We do not ask for your name, email address, phone number, or contacts. If you contact support by email or phone, we receive only the information you choose to send us, and we use it to respond to your request.
- **Advertising data (future ad-supported versions):** see Section 4. Third-party advertising partners may collect device identifiers (such as your advertising ID), IP address, approximate location, ad interaction data, and diagnostics.

## 3. Analytics, Diagnostics and Third-Party SDKs

PakiGPA is built using third-party platform and open-source components (such as Expo and React Native), so third-party SDKs and components are present in the App. The current version does not send usage analytics or crash reports to us. Future versions may include a third-party advertising SDK as described in Section 4. If we introduce analytics or crash-reporting services in the future, we will update this Privacy Policy before they are enabled and describe the provider, the data involved, and any available choices.

## 4. Advertising (Future Ad-Supported Versions)

The current build ships without an advertising SDK. This section explains how advertising would work if it is added in a future release, and this Privacy Policy is written to cover those future ad-supported versions as well.

If advertising is enabled in a future version, it is planned initially for Android only. Ad-supported versions may display banner advertisements served by third-party advertising partners, including **Unity Ads** (Unity Technologies). Interstitial and rewarded ads are not part of the current plan, and the iOS version does not include advertising configuration. If these plans change, this Privacy Policy will be updated before the change takes effect.

When advertisements are shown, the advertising partner and its service providers may collect and process:

- Device identifiers, such as the Android advertising ID and other app or device identifiers
- IP address and approximate location derived from the IP address
- Ad interaction data, such as impressions, clicks, views, and ad performance
- Diagnostic and device information, such as device model, operating system, app version, and performance or crash logs

Unity Ads processes this information under its own privacy policy, available at [Unity's Privacy Policy](https://unity.com/legal/privacy-policy). We do not send your academic data (programs, semesters, courses, grades, or custom scales) to advertising partners.

Before any ad-supported version is released, we will update this Privacy Policy, revise the Effective date, and disclose the advertising partner and its data practices. Where required by law or platform policy, we will provide in-app notice or choices. You can also manage or reset your advertising ID in your device's settings.

## 5. Data Deletion

Because your academic data is stored locally:

- **Uninstalling the App removes the App's local data from your device.** We do not keep a server copy of your academic data that could restore it. Data in any device or operating-system backup you have enabled is controlled by that backup service and its settings.
- The App also provides an in-app **"Clear All Data"** option in Settings that immediately erases every record from local storage.
- You can export your data as a JSON backup at any time if you want a copy before deleting.
- Data collected by third-party advertising partners, if ads are enabled in a future version, is held by those partners and is subject to their privacy policies and deletion tools (see Section 4).

## 6. Permissions

The current version requests local file access only when you choose to export or restore a backup. It does not request access to your contacts, camera, microphone, or precise device location. Future ad-supported versions may require network access and other platform permissions used by the advertising SDK (for example, internet access and access to the advertising identifier on Android), as described in Section 4.

## 7. Children's Privacy

The App is **not directed at children under 13**, and we do not knowingly collect personal information from children under 13. Academic data stays local as described in Section 2. In future ad-supported versions, third-party advertising partners may process limited device and ad-interaction data as described in Section 4; any advertising will be configured to respect applicable children's privacy requirements and age-related settings.

## 8. Third-Party Services

Opening the Play Store listing (Rate) or using the share sheet (Share, transcript export, backup export/restore) happens through your device's own system components and is governed by their respective policies. Future ad-supported versions will use third-party advertising services such as Unity Ads, governed by their own privacy policies (see Section 4).

## 9. Changes to This Policy

We may update this Privacy Policy from time to time. We will update it **before** advertising is enabled in any version of the App. Material changes will be communicated through an in-app notice where appropriate, and the "Effective date" above will be revised. The version of the policy in the App version you are using governs that version's behavior.

## 10. Contact

For any privacy questions or concerns:

**HAMZA**  
Email: hamzapowerplayer.global@gmail.com  
Phone: +92 312 9584661
`.trim();
