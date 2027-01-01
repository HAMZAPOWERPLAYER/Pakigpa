package expo.modules.pakigpaunity

import android.content.Context
import android.view.ViewGroup
import com.unity3d.ads.*
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.views.ExpoView
import expo.modules.kotlin.viewevent.EventDispatcher

private object UnitySession {
  var state = "DISABLED"
  var attempted = false
}

class PakigpaUnityModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PakigpaUnityAds")
    // Call only after an approved consent provider has supplied the decision.
    AsyncFunction("initialize") { gameId: String, testMode: Boolean, consent: Boolean ->
      val activity = appContext.currentActivity
      if (activity == null || UnitySession.attempted || !consent) {
        UnitySession.state
      } else {
        UnitySession.attempted = true
        UnitySession.state = "INITIALIZING"
        activity.runOnUiThread {
          try {
            UnityAds.userConsent = consent
            val config = InitializationConfiguration.Builder(gameId)
              .withContext(activity.applicationContext).withTestMode(testMode).build()
            UnityAds.initialize(config, InitializationListener { error ->
              UnitySession.state = if (error == null) "INITIALIZED" else "FAILED"
            })
          } catch (_: Exception) { UnitySession.state = "FAILED" }
        }
        UnitySession.state
      }
    }
    Function("status") { UnitySession.state }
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
    if (UnitySession.state != "INITIALIZED") return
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
          if (current != generation) return@post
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
