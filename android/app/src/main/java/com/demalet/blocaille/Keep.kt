package com.demalet.blocaille

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log

/** Tant qu'un téléphone tient une partie, Android ne l'endort pas quand son joueur passe un moment dans une autre application. */
class Keep : Service() {
    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel(CHANNEL, "Partie ouverte", NotificationManager.IMPORTANCE_LOW))
        val back = PendingIntent.getActivity(this, 0, packageManager.getLaunchIntentForPackage(packageName), PendingIntent.FLAG_IMMUTABLE)
        val n = Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.ic_partie).setContentTitle("Partie ouverte").setContentText("Les autres joueurs restent connectés.").setContentIntent(back).setOngoing(true).build()
        try { if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE) else startForeground(1, n) } catch (e: Exception) { Log.w(LanHost.TAG, "partie gardée : refus", e); stopSelf() }
        return START_NOT_STICKY
    }

    override fun onTaskRemoved(i: Intent?) = stopSelf()

    companion object {
        private const val CHANNEL = "partie"
        /** Appelé application visible : l'ouverture simple suffit, sans délai imposé pour l'avis. */
        fun start(c: Context) { try { c.startService(Intent(c, Keep::class.java)) } catch (e: Exception) { Log.w(LanHost.TAG, "partie gardée : refus", e) } }
        fun stop(c: Context) { c.stopService(Intent(c, Keep::class.java)) }
    }
}
