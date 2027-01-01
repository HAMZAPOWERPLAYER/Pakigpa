package expo.modules.pakigpaunity

import android.content.Context
import android.os.SystemClock
import android.view.ViewGroup
import com.unity3d.ads.*
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.views.ExpoView
import expo.modules.kotlin.viewevent.EventDispatcher

private object UnitySession {
  @Volatile var state = "DISABLED"
  @Volatile var attempted = false
  var interstitial: InterstitialAd? = null
  var loading = false
  var showing = false
  var presentations = 0
  var lastPresentation = 0L
  var privacyAllowed = false

  fun privacy(kind: String, value: Boolean, allowed: Boolean): Boolean {
    privacyAllowed = allowed
    // Unity accepts one authoritative signal per applicable framework.
    UnityAds.userConsent = null
    UnityAds.userOptOut = null
    UnityAds.nonBehavioral = null
    when (kind) {
      "opt-in" -> UnityAds.userConsent = value
      "opt-out" -> UnityAds.userOptOut = value
      "non-behavioral" -> UnityAds.nonBehavioral = value
      else -> { privacyAllowed = false; return false }
    }
    if (!allowed) interstitial = null
    return true
  }
}

class PakigpaUnityModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PakigpaUnityAds")
    AsyncFunction("initialize") { gameId: String, testMode: Boolean, kind: String, value: Boolean, allowed: Boolean, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) { promise.resolve("FAILED"); return@AsyncFunction }
      activity.runOnUiThread {
        try {
          if (!UnitySession.privacy(kind, value, allowed) || !allowed) {
            promise.resolve("WAITING_FOR_CONSENT")
          } else if (UnitySession.attempted) {
            promise.resolve(UnitySession.state)
          } else {
            UnitySession.attempted = true
            UnitySession.state = "INITIALIZING"
            val config = InitializationConfiguration.Builder(gameId)
              .withContext(activity.applicationContext).withTestMode(testMode).build()
            UnityAds.initialize(config, InitializationListener { error ->
              UnitySession.state = if (error == null) "INITIALIZED" else "FAILED"
              promise.resolve(UnitySession.state)
            })
          }
        } catch (_: Exception) {
          UnitySession.state = "FAILED"
          promise.resolve("FAILED")
        }
      }
    }
    AsyncFunction("updatePrivacy") { kind: String, value: Boolean, allowed: Boolean, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) { promise.resolve(false); return@AsyncFunction }
      activity.runOnUiThread {
        try { promise.resolve(UnitySession.privacy(kind, value, allowed)) }
        catch (_: Exception) { UnitySession.privacyAllowed = false; promise.resolve(false) }
      }
    }
    Function("status") { UnitySession.state }
    AsyncFunction("stopAds") { promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) { promise.resolve(false); return@AsyncFunction }
      activity.runOnUiThread {
        UnitySession.privacyAllowed = false
        UnitySession.interstitial = null
        promise.resolve(true)
      }
    }
    AsyncFunction("loadInterstitial") { id: String, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) { promise.resolve(false); return@AsyncFunction }
      activity.runOnUiThread {
        if (UnitySession.state != "INITIALIZED" || !UnitySession.privacyAllowed ||
          UnitySession.loading || UnitySession.showing || UnitySession.presentations >= 1) {
          promise.resolve(false)
        } else if (UnitySession.interstitial != null) {
          promise.resolve(true)
        } else {
          UnitySession.loading = true
          try {
            InterstitialAd.load(LoadConfiguration.Builder(id).build(), LoadListener { ad: InterstitialAd?, error: UnityAdsError? ->
              activity.runOnUiThread {
                UnitySession.loading = false
                if (ad != null && error == null && UnitySession.privacyAllowed) {
                  UnitySession.interstitial = ad
                  ad.onAdExpired = AdExpiredListener { expired ->
                    activity.runOnUiThread { if (UnitySession.interstitial === expired) UnitySession.interstitial = null }
                  }
                  promise.resolve(true)
                } else promise.resolve(false)
              }
            })
          } catch (_: Exception) { UnitySession.loading = false; promise.resolve(false) }
        }
      }
    }
    AsyncFunction("showInterstitial") { promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) { promise.resolve(false); return@AsyncFunction }
      activity.runOnUiThread {
        val ad = UnitySession.interstitial
        val now = SystemClock.elapsedRealtime()
        if (ad == null || !UnitySession.privacyAllowed || UnitySession.showing ||
          UnitySession.presentations >= 1 || (UnitySession.lastPresentation > 0 && now - UnitySession.lastPresentation < 600000)) {
          promise.resolve(false)
        } else {
          UnitySession.interstitial = null
          UnitySession.showing = true
          try {
            ad.show(activity, ShowConfiguration.Builder().build(), object : InterstitialShowListener {
              override fun onStarted(ad: InterstitialAd) { UnitySession.presentations++; UnitySession.lastPresentation = SystemClock.elapsedRealtime() }
              override fun onClicked(ad: InterstitialAd) {}
              override fun onCompleted(ad: InterstitialAd, state: ShowFinishState) { UnitySession.showing = false; promise.resolve(true) }
              override fun onFailed(ad: InterstitialAd, error: UnityAdsError) { UnitySession.showing = false; promise.resolve(false) }
            })
          } catch (_: Exception) { UnitySession.showing = false; promise.resolve(false) }
        }
      }
    }
    View(PakigpaUnityBanner::class) {
      Events("onAdEvent")
      Prop("placementId") { view: PakigpaUnityBanner, id: String -> view.load(id) }
      OnViewDestroys { view: PakigpaUnityBanner -> view.dispose() }
    }
  }
}

class PakigpaUnityBanner(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  override val shouldUseAndroidLayout = true
  private val onAdEvent by EventDispatcher()
  private var generation = 0
  private var banner: BannerAd? = null

  fun load(id: String) {
    dispose()
    if (UnitySession.state != "INITIALIZED" || !UnitySession.privacyAllowed) return
    val current = generation
    val listener = object : BannerShowListener {
      override fun onImpression(ad: BannerAd) { post { if (current == generation) onAdEvent(mapOf("type" to "impression")) } }
      override fun onClicked(ad: BannerAd) { post { if (current == generation) onAdEvent(mapOf("type" to "click")) } }
      override fun onFailedToShow(ad: BannerAd, error: UnityAdsError) { post { if (current == generation) onAdEvent(mapOf("type" to "failed")) } }
    }
    try {
      val config = BannerConfiguration.Builder(id, BannerSize(320, 50), listener).build()
      BannerAd.load(config, LoadListener { ad: BannerAd?, error: UnityAdsError? ->
        post {
          if (current != generation || !UnitySession.privacyAllowed) return@post
          if (ad == null || error != null) {
            onAdEvent(mapOf("type" to "failed"))
          } else {
            banner = ad
            val child = ad.view
            (child.parent as? ViewGroup)?.removeView(child)
            addView(child)
            onAdEvent(mapOf("type" to "loaded"))
          }
        }
      })
    } catch (_: Exception) { onAdEvent(mapOf("type" to "failed")) }
  }

  fun dispose() {
    generation++
    removeAllViews()
    banner = null
  }

  override fun onDetachedFromWindow() {
    dispose()
    super.onDetachedFromWindow()
  }
}
