package com.demalet.blocaille

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.provider.Settings
import android.util.Log
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/** Mises à jour prises dans les publications GitHub du dépôt : manifeste, APK, empreinte vérifiée, installation par Android. */
class Updater(private val ctx: Context, private val tell: (JSONObject) -> Unit) {
    private class Next(val version: String, val file: String, val sha: String, val size: Long)
    private var next: Next? = null
    private var ready: File? = null
    private var asked: Intent? = null
    @Volatile private var busy = false
    var front = false
        set(v) { field = v; if (v) asked?.let { asked = null; ctx.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } }

    init { live = this }

    private var seen = -DELAY
    /** Au lancement et à chaque retour au premier plan : une application gardée ouverte voit aussi les nouvelles versions. */
    fun check() {
        val t = SystemClock.elapsedRealtime(); if (busy || t - seen < DELAY) return; seen = t
        thread(name = "maj") { look() }
    }
    private fun look() {
        try {
            val c = (URL(GIT + "latest/download/latest.json").openConnection() as HttpURLConnection).apply { connectTimeout = 10_000; readTimeout = 15_000; setRequestProperty("User-Agent", "Blocaille") }
            val o = JSONObject(try { c.inputStream.use { String(it.readBytes()) } } finally { c.disconnect() }); val n = Next(o.getString("version"), o.getString("file"), o.getString("sha256"), o.getLong("size"))
            require(Regex("[0-9a-f]{64}").matches(n.sha) && n.size in 1..(100L shl 20) && Regex("Blocaille[A-Za-z0-9._-]{0,60}\\.apk").matches(n.file) && Regex("[0-9.]{1,20}").matches(n.version))
            if (o.getInt("versionCode") > BuildConfig.VERSION_CODE && !busy && n.version != next?.version) { next = n; ready = null; say("new") }
        } catch (e: Exception) { seen = -DELAY; Log.i(LanHost.TAG, "maj : ${e.message}") }
    }
    /** Dernier état connu : la page qui s'ouvre après la réponse de GitHub le redemande. */
    @Volatile var last: JSONObject? = null; private set
    private fun say(state: String, part: Float = 0f, why: String = "") { last = JSONObject().put("e", "update").put("state", state).put("version", next?.version ?: "").put("part", part.toDouble()).put("why", why).also(tell) }

    fun install() {
        val n = next ?: return; if (busy) return
        if (!ctx.packageManager.canRequestPackageInstalls()) { ctx.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${ctx.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return }
        ready?.takeIf { it.isFile }?.let { if (byHand(it)) return }
        busy = true; say("load")
        thread(name = "maj") {
            val f = File(File(ctx.cacheDir, "update").apply { mkdirs() }, n.file.removeSuffix(".apk") + "-" + n.sha.take(12) + ".apk")
            try {
                f.parentFile?.listFiles()?.forEach { if (it != f) it.delete() }; var last = 0f
                Fetch(URL(GIT + "download/v${n.version}/${n.file}"), n.size, n.sha, f, "Blocaille/${BuildConfig.VERSION_NAME}").get { k -> if (k - last > .02f || k == 1f) { last = k; say("load", k) } }
                commit(f)
            } catch (e: Exception) { Log.w(LanHost.TAG, "maj", e); say("fail", why = if (e is java.net.UnknownHostException || e is java.net.ConnectException) "Pas de connexion" else "Téléchargement interrompu") }
            busy = false
        }
    }
    private fun byHand(f: File) = try {
        ctx.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(FileProvider.getUriForFile(ctx, ctx.packageName + ".files", f), "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)); true
    } catch (_: Exception) { false }
    private fun commit(f: File) {
        val pi = ctx.packageManager.packageInstaller; pi.mySessions.forEach { try { pi.abandonSession(it.sessionId) } catch (_: Exception) { } }
        val p = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply { setAppPackageName(ctx.packageName); setSize(f.length()); if (Build.VERSION.SDK_INT >= 31) setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED) }
        val id = pi.createSession(p); ready = f
        pi.openSession(id).use { s -> s.openWrite("apk", 0, f.length()).use { o -> f.inputStream().use { it.copyTo(o) }; s.fsync(o) }
            s.commit(PendingIntent.getBroadcast(ctx, id, Intent(ctx, InstallReceiver::class.java), PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)).intentSender) }
    }
    internal fun answer(status: Int, ask: Intent?) = when (status) {
        PackageInstaller.STATUS_PENDING_USER_ACTION -> { asked = ask; if (front) front = true; Unit }
        PackageInstaller.STATUS_SUCCESS -> Unit
        PackageInstaller.STATUS_FAILURE_STORAGE -> say("fail", why = "Plus assez de place")
        else -> say("fail", why = "Installation refusée")
    }
    companion object { const val GIT = "https://github.com/jeandemalet/blocaille/releases/"; private const val DELAY = 60_000L; var live: Updater? = null }
}
class InstallReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { @Suppress("DEPRECATION") Updater.live?.answer(i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE), i.getParcelableExtra(Intent.EXTRA_INTENT)) }
}
