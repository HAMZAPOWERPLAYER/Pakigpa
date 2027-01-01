# Part 6 — Unity Ads integration readiness

**Status: partial implementation, blocked for activation.** An Android Expo module and banner view are present, with Unity Ads 4.22.0 declared as a Gradle dependency. The application remains ad-free. The owner’s Unity-only architecture is unchanged.

## Baseline and prerequisite

- `main` and `origin/main` were at `48cea27` when checked. The SDK 58 and SDK 54 baseline commits remain in history.
- Part 3 records successful Android Metro export and clean native prebuild, but no native compilation, EAS preview or device smoke test. Part 5 explicitly leaves device QA outstanding. No Part 5.1 report or preview artifact was found in the repository.
- Android SDK environment variables are unset, and `adb devices -l` listed no connected devices. No EAS CLI was on PATH. Cloud build history and device results could not be independently verified.
- The requested Part 5.1 gate therefore remains unconfirmed. A Metro export or prebuild does not establish native runtime compatibility.

## Unity compatibility and dashboard evidence

Unity documents Android SDK 4.22.0, released 13 November 2026. The requested Maven coordinate is `com.unity3d.ads:unity-ads:4.22.0`. Unity's changelog notes reduced ad performance may occur with direct legacy integration from April 2026, while stating direct integration continues to receive fill. Unity recommends bidding through LevelPlay for improved performance. The owner has excluded mediation, so no alternate provider was introduced.

Unity says new waterfall placements can no longer be created after 11 August 2026. Existing unconverted placements may continue serving but are no longer editable. Names alone cannot establish whether this project has usable direct ad units or bidding placements. The dashboard was not available for inspection. The supplied Game ID `800572484`, banner `BP_Banner_Android` and interstitial `BP_Interstitial_Android` remain owner-provided and unverified. No dashboard settings were changed. Do not substitute Unity's default interstitial unit.

Sources: [Android integration](https://docs.unity.com/en-us/ads-android/4.22.0/sdk-integration), [changelog](https://docs.unity.com/en-us/grow/ads/Changelog), [ad units and placements](https://docs.unity.com/en-us/grow/dashboard/ad-units), [ad controls](https://docs.unity.com/en-us/grow/dashboard/ad-controls).

## Proposed implementation after prerequisites

Use an Android-only local Expo module with Kotlin and an idempotent config plugin. Keep the typed identifiers and release flags in one source. Add the Maven dependency through generated native configuration; retain the existing EAS identity and iOS behavior. The [Expo module and plugin tutorial](https://docs.expo.dev/modules/config-plugin-and-native-module-tutorial/) describes the extension points. The module is autolinked on Android. The first native compilation attempt timed out while downloading Gradle; the 45-second retry also timed out before compilation completed. Native compilation is unverified.

A process-level initialization manager should wait for the applicable consent decision, initialize once, expose disabled/waiting/initializing/initialized/failed/disposed status, and avoid repeated retries. Keep all academic data and calculations independent. Banner views should exist only on a visible eligible screen after initialization, release resources on removal, and handle foreground transitions. Prefer one clearly labeled ad region below the Home academic summary and actions, outside input and navigation areas. No banner should be created during onboarding, editing, recovery or export. Interstitial capability remains disabled by default, with no automatic presentation. Test-mode builds and explicit production configuration are required.

## Privacy and audience

Unity requires consent configuration before or during initialization. The [developer consent guide](https://docs.unity.com/en-us/ads-android/4.22.0/privacy/developer-consent) and [disclosure guide](https://docs.unity.com/en-us/ads-android/4.22.0/privacy/developer-consent/disclosures) should be reviewed with the actual supported regions and audience. No approved consent mechanism or Play target-audience declaration was available in the repository. A generic Continue action is insufficient. Resolve whether a CMP or another supported implementation is required before selecting one. Store choices separately from academic records and backups, offer revisiting and refusal, and prevent initialization when choices are unavailable or stale.

The current policy and store listing describe ads as a future feature. Before enabling ads, update those statements with verified SDK data practices and applicable choices. Draft disclosure for review: “The Android app may use Unity Ads to display clearly labeled advertisements. If enabled, Unity may process device and ad-interaction information for advertising and measurement. Your academic records remain local unless you choose to export them.” Verify all categories, purposes, sharing and retention against the chosen SDK and actual configuration before publishing. This is a draft, not a legal determination.

Review the [Google Play Data safety guidance](https://support.google.com/googleplay/android-developer/answer/10787469), [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311), and [Families SDK list](https://support.google.com/googleplay/android-developer/answer/12955712). Confirm the actual target age groups and exact SDK eligibility if children are included. Configure age-appropriate Unity Ad Controls and review creatives regularly. Filtering cannot guarantee all creatives are suitable. Play declarations and dashboard controls require owner access and approval.

## app-ads.txt

The public website [hamzapowerplayer.com](https://hamzapowerplayer.com) redirects to the www host. Its public page alone does not establish the Play listing association or Unity publisher identity. Confirm the developer website in Play Console and obtain the exact seller record from the Unity account. Publish only the verified record at the appropriate host. No seller ID or file was fabricated.

## Validation and limits

The baseline Jest, combined verify and Android export commands were each stopped after 65 seconds (timeout exit 124). They did not complete in this run. Part 5 previously reported 250 passing tests. No native SDK initialization, banner display, consent interaction, native build, device test, or performance measurement has been performed for Unity. No Android prebuild with Unity or EAS preview was generated. There are no measured APK size, startup, memory or battery deltas. Existing SQLite, routes, dependencies, legal text and EAS configuration are unchanged.

## Owner actions

1. Supply a successful SDK 58 preview APK and basic device QA results, including offline launch and existing data.
2. Confirm the Unity dashboard project, ad unit types and direct-integration eligibility for the supplied IDs. Decide how to proceed if only bidding is available.
3. Confirm Play target audiences, regions and the consent solution. Review disclosure drafts and age controls.
4. Provide the verified Unity seller record and confirm the store website association.
5. After these gates, implement and test the module, run Android prebuild and Gradle compilation, obtain an EAS preview, and verify test ads, refusal, lifecycle and offline behavior on a device. Measure before and after. Keep interstitials and live ads disabled until explicitly approved.

## Partial implementation and verification

- Added the Android-only local Expo module under `modules/unity-ads`, a Kotlin initialization entry point and a native banner view. The module declares the Unity dependency in its own Gradle file.
- Added typed identifiers and disabled-by-default flags in `src/ads/unityConfig.ts` and gate tests in `__tests__/unit/unityConfig.test.ts`.
- TypeScript, the two new Jest tests, Android prebuild and Expo autolinking passed in the latest check. Prebuild used an isolated temporary copy.
- The native view is not connected to Home or a JavaScript bridge facade. Interstitial support, an approved consent provider, release configuration and privacy settings remain unimplemented.
- No Unity ads have been displayed or tested on a device. No production release has been made.

## Production configuration and remaining evidence

The EAS production profile selects live mode and an AAB. Development and preview select test mode. Both format capabilities are enabled. The native manager limits interstitials to one per session and at least ten minutes between presentations. The only presentation hook is the explicit Help & Support back action; no launch or academic workflow triggers an interstitial. Home displays a labeled banner only after initialization and an allowed privacy decision.

The approved consent solution has not been supplied. Its adapter must call `publishUnityPrivacyDecision` with the applicable opt-in, opt-out or non-behavioral signal and whether ads are allowed, and update the decision on refusal or withdrawal. Until then no SDK initialization or ad request occurs. Do not substitute a generic acceptance button. The owner must supply the audience, regions and approved solution and review the updated disclosures before live distribution.

Verify in Unity Dashboard that Android Game ID 800572484 owns both named units, that their formats are banner and interstitial respectively, and that they support direct integration rather than bidding-only delivery. Confirm test mode and test devices, age controls and creative exclusions. Confirm the Play target audience and applicable Families requirements. Verify the actual SDK data disclosures and seller record before publishing. Dashboard and device checks remain unverified.

### Latest verification

TypeScript passed, and the focused Unity gate suite passed two tests. The full Jest run, Android Metro export and native Gradle compile each reached their time limit in the latest attempt. No native build or device ad display has been verified. Production mode selects live ads only after the approved consent adapter supplies an allowed decision. Dashboard compatibility, age settings and device test results remain outstanding.
