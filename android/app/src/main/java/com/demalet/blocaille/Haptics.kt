package com.demalet.blocaille

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.SystemClock
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/** Vibrations demandées au vibreur lui-même : le « retour tactile » des Galaxy, souvent coupé, n'y change rien. */
class Haptics(ctx: Context) {
    private val motor = (if (Build.VERSION.SDK_INT >= 31) ctx.getSystemService(VibratorManager::class.java)?.defaultVibrator else @Suppress("DEPRECATION") (ctx.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator))?.takeIf { it.hasVibrator() }
    private var last = 0L; private var force = 0
    private fun ready(id: Int, ms: Long) = if (Build.VERSION.SDK_INT >= 29) VibrationEffect.createPredefined(id) else VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE)
    private val set = mapOf(
        "tick" to (ready(2, 8) to 1), "click" to (ready(0, 16) to 2), "heavy" to (ready(5, 30) to 3), "twice" to (ready(1, 40) to 3),
        "fall" to (VibrationEffect.createWaveform(longArrayOf(0, 50, 70, 70, 80, 150), intArrayOf(0, 255, 0, 190, 0, 120), -1) to 4))

    fun play(k: String) {
        val m = motor ?: return; val (e, f) = set[k] ?: return
        val now = SystemClock.uptimeMillis(); if (now - last < 40 && f <= force) return; last = now; force = f
        try {
            if (Build.VERSION.SDK_INT >= 33) m.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA))
            else @Suppress("DEPRECATION") m.vibrate(e, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).build())
        } catch (_: Exception) { }
    }
}
