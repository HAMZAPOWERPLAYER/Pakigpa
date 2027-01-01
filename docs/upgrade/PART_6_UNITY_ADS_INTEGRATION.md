# Part 6 — Unity Ads Android integration

## Configuration

The local Android Expo module declares `com.unity3d.ads:unity-ads:4.22.0`. The typed configuration contains Game ID `800572484`, banner `BP_Banner_Android` and interstitial `BP_Interstitial_Android`. The EAS production profile builds an AAB with `UNITY_ADS_ENABLED=true`, `UNITY_BANNER_ENABLED=true`, `UNITY_INTERSTITIAL_ENABLED=true` and `UNITY_ADS_TEST_MODE=false`. Development and preview use test mode. Local builds default to test mode.

Home hosts the banner after initialization. The explicit Help & Support back action may show a preloaded interstitial. Native code caps presentation at one per process session and enforces a ten-minute minimum interval. Neither format interrupts academic entry or calculations.

## Developer consent

The selected approach is [Unity Developer Consent](https://docs.unity.com/en-us/ads-android/4.22.0/privacy/developer-consent/solution/custom-consent) using the [non-TCF option](https://docs.unity.com/en-us/ads-android/4.22.0/privacy/developer-consent/frameworks/gdpr/tcf-and-non-tcf-consent). Unity supports this path for direct integration. The app presents explicit choices in Advertising privacy and stores them separately from academic backups. Choices expire after 180 days as a product policy. Missing, expired, refused or under-18 choices prevent ad requests. Academic features remain available.

For adult users who explicitly choose ads, EEA/UK and Brazil choices map to Unity's opt-in signal. US choices map to the opt-out signal. Other regions allow contextual ads only with the non-behavioral signal. Personalized ads require an explicit choice. The app does not collect a birth date or location. This is a conservative product policy and requires legal review for the actual distribution regions. It is not a certified TCF CMP or a substitute for applicable legal obligations. Users can revisit or withdraw choices in Settings.

## Owner-side checks

Confirm in Unity Dashboard that both placement IDs belong to the Android game, have the correct formats and support direct integration. Confirm test devices, age settings and suitable creative/category controls. Review the actual Play target audience and Families requirements. Review regional legal applicability, disclosures and Google Play Data Safety before publishing. Obtain the official app-ads.txt seller record from Unity and confirm the store website association. Do not invent a seller ID.

Unity notes that direct legacy integration may have lower ad performance than bidding. This project retains the requested Unity-only architecture. See [Unity ad units](https://docs.unity.com/en-us/grow/dashboard/ad-units) and [Ad Controls](https://docs.unity.com/en-us/grow/dashboard/ad-controls).

## Verification

Focused consent and configuration tests passed. Expo public config was generated successfully. Native Gradle compilation, Android export and full Jest verification previously timed out in this environment. Native compilation, actual Unity test ads, real-device lifecycle checks and EAS preview remain unverified. No live ad delivery or production release is claimed. Run a preview APK with test mode, verify both formats and refusal on a device, and then review the production AAB and dashboard settings.
