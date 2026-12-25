package com.demalet.blocaille

import android.Manifest
import android.annotation.SuppressLint
import android.app.UiModeManager
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Rect
import android.graphics.drawable.ColorDrawable
import android.net.Uri
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.util.Log
import android.view.View
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger
import kotlin.concurrent.thread

/** Le jeu est la page embarquée ; l'application lui donne ce qu'un navigateur n'a pas : Wi-Fi local, Bluetooth, vibreur, mises à jour. */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private lateinit var haptics: Haptics
    private lateinit var updater: Updater
    private val main = Handler(Looper.getMainLooper())
    @Volatile private var page: JavaScriptReplyProxy? = null
    private val wires = ConcurrentHashMap<Int, Wire>()
    private val ids = AtomicInteger()
    private var lan: LanHost? = null
    private var scan: LanScan? = null
    private var near: Near? = null
    private var hosted: Pair<String, String>? = null
    private var scanning = false; private var nearHost = false; private var nearScan = false; private var btAsked = false
    private var code: String? = null; private var urls = emptyList<String>()

    private val grant = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { if (granted()) { bluetoothOn(); radio() }; net(true) }
    private val turnOn = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { radio(true) }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(saved: Bundle?) {
        super.onCreate(saved)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (Build.VERSION.SDK_INT >= 28) window.attributes = window.attributes.apply { layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES }
        @Suppress("DEPRECATION") (windowManager.defaultDisplay).let { d -> val now = d.mode; d.supportedModes.filter { it.physicalWidth == now.physicalWidth && it.physicalHeight == now.physicalHeight }.maxByOrNull { it.refreshRate }?.let { m -> window.attributes = window.attributes.apply { preferredDisplayModeId = m.modeId } } }
        haptics = Haptics(this); updater = Updater(applicationContext) { emit(it) }
        near = Near(applicationContext, { w, host, ref -> opened(w, host, ref) }, ::got, ::gone, { ref, c, n -> emit(JSONObject().put("e", "found").put("via", "bt").put("ref", ref).put("code", c).put("name", n)) }, { emit(JSONObject().put("e", "lost").put("ref", it)) }, ::failed)
        code = codeOf(intent); build()
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) { override fun handleOnBackPressed() { if (page == null) finish() else emit(JSONObject().put("e", "back")) } })
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun build() {
        if (0 != applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) WebView.setWebContentsDebuggingEnabled(true)
        web = Page(this).apply {
            setBackgroundColor(ContextCompat.getColor(context, R.color.fond)); overScrollMode = View.OVER_SCROLL_NEVER; isVerticalScrollBarEnabled = false; isHapticFeedbackEnabled = false
            settings.apply { javaScriptEnabled = true; domStorageEnabled = true; mediaPlaybackRequiresUserGesture = false; textZoom = 100; setSupportZoom(false); allowFileAccess = false; allowContentAccess = false }
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? {
                    if (r.url.host != HOST) return null; val n = (r.url.path ?: "/").removePrefix("/").ifEmpty { "index.html" }; val m = LanHost.mime(n)
                    return try { WebResourceResponse(m.substringBefore(';'), if ("charset" in m) "utf-8" else null, 200, "OK", mapOf("Cache-Control" to "no-cache"), assets.open("web/$n")) } catch (_: Exception) { WebResourceResponse("text/plain", "utf-8", 404, "Absent", emptyMap(), "".byteInputStream()) }
                }
                override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean { if (r.url.host == HOST) return false; try { startActivity(Intent(Intent.ACTION_VIEW, r.url)) } catch (_: Exception) { }; return true }
                override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean { page = null; quiet(); (v.parent as? android.view.ViewGroup)?.removeView(v); v.destroy(); build(); return true }
            }
        }
        setContentView(web); web.requestFocus()
        ViewCompat.setOnApplyWindowInsetsListener(web) { v, i ->
            val c = i.getInsets(WindowInsetsCompat.Type.displayCutout()); val k = i.getInsets(WindowInsetsCompat.Type.ime()); v.setPadding(0, 0, 0, k.bottom); (v.layoutParams as? android.view.ViewGroup.MarginLayoutParams)?.let { if (it.bottomMargin != k.bottom) { it.bottomMargin = k.bottom; v.layoutParams = it } }
            val d = resources.displayMetrics.density; inset = listOf(c.top / d, c.right / d, c.bottom / d, c.left / d); insets(); WindowInsetsCompat.CONSUMED
        }
        web.addOnLayoutChangeListener { v, _, _, _, _, _, _, _, _ -> if (Build.VERSION.SDK_INT >= 29) v.systemGestureExclusionRects = listOf(Rect(0, 0, v.width, v.height)) }
        bars()
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) { web.loadData("Mets à jour Android System WebView dans le Play Store.", "text/html; charset=utf-8", "utf-8"); return }
        WebViewCompat.addWebMessageListener(web, "Native", setOf("https://$HOST")) { _, m, _, top, reply -> if (top) { page = reply; m.data?.let(::heard) } }
        web.loadUrl("https://$HOST/index.html")
    }
    /** Hôte d'une partie : la page se croit toujours visible, sinon ses horloges tombent à un battement par seconde quand on sort de l'application. */
    private inner class Page(c: Context) : WebView(c) { override fun onWindowVisibilityChanged(v: Int) { if (hosted == null || v == View.VISIBLE) super.onWindowVisibilityChanged(v); if (hosted != null) away(v != View.VISIBLE) } }
    /** Dit à la page de ne plus rien dessiner : sans écran, chaque image la bloquerait. */
    private fun away(on: Boolean) = emit(JSONObject().put("e", "away").put("on", on))

    // --- L'hôte s'absente ---
    private var cpu: PowerManager.WakeLock? = null; private var wifi: WifiManager.WifiLock? = null
    private val tired = Runnable { rest(); Keep.stop(this) }
    @Suppress("DEPRECATION")
    private fun hold() {
        try { cpu = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "blocaille:partie").apply { acquire(AWAY) } } catch (e: Exception) { Log.w(LanHost.TAG, "veille", e) }
        try { wifi = (applicationContext.getSystemService(WIFI_SERVICE) as WifiManager).createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "blocaille:partie").apply { acquire() } } catch (e: Exception) { Log.w(LanHost.TAG, "wifi", e) }
        main.postDelayed(tired, AWAY)
    }
    private fun rest() { main.removeCallbacks(tired); try { cpu?.takeIf { it.isHeld }?.release(); wifi?.takeIf { it.isHeld }?.release() } catch (_: Exception) { }; cpu = null; wifi = null }
    override fun onStop() { super.onStop(); if (hosted != null) { hold(); away(true) } }
    override fun onStart() { super.onStart(); rest(); if (hosted != null) { Keep.start(this); away(false) } }

    private var inset = listOf(0f, 0f, 0f, 0f)
    private fun insets() = emit(JSONObject().put("e", "insets").apply { listOf("t", "r", "b", "l").forEachIndexed { i, k -> put(k, inset[i].toDouble()) } })

    // --- Clair ou sombre ---
    private fun dark(c: Configuration = resources.configuration) = c.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
    private fun night(c: Configuration = resources.configuration) = emit(JSONObject().put("e", "night").put("on", dark(c)))
    /** Le choix fait dans le jeu vaut aussi pour l'écran de lancement (Android 12 et plus). */
    private fun theme(k: String) { if (Build.VERSION.SDK_INT >= 31) getSystemService(UiModeManager::class.java)?.setApplicationNightMode(when (k) { "light" -> UiModeManager.MODE_NIGHT_NO; "dark" -> UiModeManager.MODE_NIGHT_YES; else -> UiModeManager.MODE_NIGHT_AUTO }) }
    override fun onConfigurationChanged(c: Configuration) {
        super.onConfigurationChanged(c); val fond = if (dark(c)) 0xFF131519.toInt() else 0xFFE6E8EB.toInt()
        window.setBackgroundDrawable(ColorDrawable(fond)); web.setBackgroundColor(fond); night(c); bars()
    }
    private fun bars() = WindowCompat.getInsetsController(window, window.decorView).run { systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE; hide(WindowInsetsCompat.Type.systemBars()) }

    // --- Messages vers la page ---
    private fun raw(s: String) { if (Looper.myLooper() == Looper.getMainLooper()) post(s) else main.post { post(s) } }
    private fun post(s: String) { try { page?.postMessage(s) } catch (_: Exception) { } }
    private fun emit(o: JSONObject) = raw(o.toString())
    private val back = ConcurrentHashMap<Wire, Int>()
    private fun opened(w: Wire, host: Boolean, ref: String) { val id = ids.incrementAndGet(); wires[id] = w; back[w] = id; emit(JSONObject().put("e", "open").put("id", id).put("via", w.via).put("host", host).put("ref", ref)) }
    private fun got(w: Wire, s: String) { back[w]?.let { raw("M$it|$s") } }
    private fun gone(w: Wire) { back.remove(w)?.let { wires.remove(it); emit(JSONObject().put("e", "close").put("id", it)) } }
    private fun failed(ref: String) = emit(JSONObject().put("e", "fail").put("ref", ref).put("why", "injoignable"))

    // --- Demandes de la page ---
    private fun heard(s: String) {
        if (s.startsWith("M")) { val i = s.indexOf('|'); wires[s.substring(1, i).toIntOrNull() ?: return]?.send(s.substring(i + 1)); return }
        val o = JSONObject(s)
        when (o.getString("c")) {
            "hello" -> { quiet(); emit(state("ready").put("version", BuildConfig.VERSION_NAME)); insets(); night(); updater.last?.let(::emit); code?.let { emit(JSONObject().put("e", "link").put("code", it)); code = null } }
            "theme" -> theme(o.optString("k"))
            "haptic" -> haptics.play(o.optString("k"))
            "host" -> host(o.getString("code"), o.optString("name"), o.optInt("n", 1))
            "unhost" -> unhost()
            "scan" -> { scanning = o.optBoolean("on"); if (scanning && scan == null) scan = LanScan(this) { c, ref -> emit(JSONObject().put("e", "found").put("via", "lan").put("ref", ref).put("code", c.optString("code")).put("name", c.optString("name")).put("n", c.optInt("n", 1))) } else if (!scanning) { scan?.close(); scan = null }; radio() }
            "join" -> join(o.getString("ref"))
            "drop" -> { val id = o.getInt("id"); wires.remove(id)?.let { back.remove(it); it.close() } }
            "perm" -> askBluetooth()
            "keep" -> if (o.optBoolean("on")) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            "share" -> startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, o.getString("text")), null))
            "update" -> updater.install()
            "exit" -> moveTaskToBack(true)
        }
    }
    private fun host(c: String, name: String, n: Int) {
        val fresh = hosted?.first != c; hosted = c to name
        if (lan == null) lan = LanHost(applicationContext, { opened(it, true, "") }, ::got, ::gone)
        lan?.card = JSONObject().put("code", c).put("name", name).put("n", n)
        if (fresh) { Keep.start(this); if (!granted() && !btAsked) askBluetooth() else radio(true); watch() }
    }
    private fun unhost() { hosted = null; rest(); Keep.stop(this); lan?.close(); lan = null; radio(); main.removeCallbacks(look) }
    private fun quiet() { scan?.close(); scan = null; scanning = false; unhost(); wires.values.forEach { it.close() }; wires.clear(); back.clear(); near?.stop() }
    private fun join(ref: String) {
        if (ref.startsWith("bt:")) { near?.join(ref); return }
        val (_, h, p) = ref.split(':'); thread(name = "rejoindre") { try { val w = LanHost.join(h, p.toInt(), ::got, ::gone); opened(w, false, ref); w.run() } catch (e: Exception) { Log.i(LanHost.TAG, "rejoindre $e"); failed(ref) } }
    }

    // --- Réseaux et Bluetooth ---
    private fun state(e: String) = JSONObject().put("e", e).put("bt", if (near?.here != true) JSONObject.NULL else granted()).put("lan", org.json.JSONArray(urls))
    /** Le partage de connexion ne prévient pas quand il s'allume : on regarde tant qu'une partie est ouverte. */
    private val look = object : Runnable { override fun run() { net(false); main.postDelayed(this, 2500) } }
    private fun watch() { main.removeCallbacks(look); main.post(look) }
    private fun net(force: Boolean) { val u = lan?.let { l -> LanHost.addresses().map { "http://$it:${l.port}/" } } ?: emptyList(); if (force || u != urls) { urls = u; emit(state("net")) } }

    private val needs = when {
        Build.VERSION.SDK_INT >= 33 -> arrayOf(Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.NEARBY_WIFI_DEVICES)
        Build.VERSION.SDK_INT >= 31 -> arrayOf(Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
        else -> arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
    }
    private fun granted() = needs.all { it == Manifest.permission.ACCESS_COARSE_LOCATION || ContextCompat.checkSelfPermission(this, it) == PackageManager.PERMISSION_GRANTED }
    private fun askBluetooth() { if (near?.here != true) return; if (granted()) { bluetoothOn(); radio() } else { btAsked = true; grant.launch(needs) } }
    private fun bluetoothOn() { try { if ((getSystemService(BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter?.isEnabled == false) turnOn.launch(Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE)) } catch (_: Exception) { } }
    /** Met la radio dans l'état voulu : annonce pour l'hôte, écoute pour les autres. */
    private fun radio(again: Boolean = false) {
        val n = near ?: return; if (!granted()) return; val h = hosted
        if (nearHost && (h == null || again)) { n.unhost(); nearHost = false }; if (nearScan && (!scanning || again)) { n.unscan(); nearScan = false }
        if (h != null && !nearHost) { n.host(h.first, h.second); nearHost = true }; if (scanning && !nearScan) { n.scan(); nearScan = true }
    }

    private fun codeOf(i: Intent?) = i?.data?.takeIf { it.scheme == "blocaille" }?.lastPathSegment?.uppercase()?.takeIf { Regex("[A-Z]{4}").matches(it) }
    override fun onNewIntent(i: Intent) { super.onNewIntent(i); codeOf(i)?.let { emit(JSONObject().put("e", "link").put("code", it)) } }
    override fun onResume() { super.onResume(); updater.front = true; updater.check() }
    override fun onPause() { super.onPause(); updater.front = false }
    override fun onWindowFocusChanged(on: Boolean) { super.onWindowFocusChanged(on); if (on) bars() }
    override fun onDestroy() { quiet(); near?.unhost(); near?.unscan(); super.onDestroy() }

    private companion object { const val HOST = "appassets.androidplatform.net"; const val AWAY = 20 * 60_000L /* au-delà, le téléphone se repose */ }
}
