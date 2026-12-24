package com.demalet.blocaille

import android.content.Context
import android.util.Log
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.nearby.Nearby
import com.google.android.gms.nearby.connection.*

/** Bluetooth entre Android, sans aucun réseau (Nearby Connections, qui prend aussi le Wi-Fi quand il est là). */
class Near(private val ctx: Context, private val opened: (Wire, Boolean, String) -> Unit, private val got: (Wire, String) -> Unit, private val gone: (Wire) -> Unit, private val seen: (String, String, String) -> Unit, private val lost: (String) -> Unit, private val failed: (String) -> Unit) {
    private inner class Link(val id: String) : Wire {
        override val via = "bt"
        override fun send(s: String) { cl.sendPayload(id, Payload.fromBytes(s.toByteArray())) }
        override fun close() { links.remove(id); cl.disconnectFromEndpoint(id) }
    }
    private val cl by lazy { Nearby.getConnectionsClient(ctx) }
    private val links = HashMap<String, Link>()
    private var hosting = false
    val here = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(ctx) == ConnectionResult.SUCCESS

    private val pay = object : PayloadCallback() {
        override fun onPayloadReceived(id: String, p: Payload) { val l = links[id] ?: return; p.asBytes()?.let { got(l, String(it)) } }
        override fun onPayloadTransferUpdate(id: String, u: PayloadTransferUpdate) {}
    }
    private val life = object : ConnectionLifecycleCallback() {
        override fun onConnectionInitiated(id: String, i: ConnectionInfo) { cl.acceptConnection(id, pay) }
        override fun onConnectionResult(id: String, r: ConnectionResolution) { if (r.status.isSuccess) { val l = Link(id); links[id] = l; opened(l, hosting, "bt:$id") } else failed("bt:$id") }
        override fun onDisconnected(id: String) { links.remove(id)?.let(gone) }
    }

    fun host(code: String, name: String) {
        if (!here) return; hosting = true
        cl.startAdvertising("$code|$name", SERVICE, life, AdvertisingOptions.Builder().setStrategy(Strategy.P2P_STAR).setConnectionType(ConnectionType.NON_DISRUPTIVE).setLowPower(false).build())
            .addOnSuccessListener { Log.i(LanHost.TAG, "bluetooth : annonce") }.addOnFailureListener { Log.w(LanHost.TAG, "bluetooth : annonce refusee", it) }
    }
    fun unhost() { if (here && hosting) { hosting = false; cl.stopAdvertising() } }
    fun scan() {
        if (!here) return
        cl.startDiscovery(SERVICE, object : EndpointDiscoveryCallback() {
            override fun onEndpointFound(id: String, i: DiscoveredEndpointInfo) { val p = i.endpointName.split('|', limit = 2); if (p.size == 2) seen("bt:$id", p[0], p[1]) }
            override fun onEndpointLost(id: String) { lost("bt:$id") }
        }, DiscoveryOptions.Builder().setStrategy(Strategy.P2P_STAR).setLowPower(false).build())
            .addOnSuccessListener { Log.i(LanHost.TAG, "bluetooth : ecoute") }.addOnFailureListener { Log.w(LanHost.TAG, "bluetooth : ecoute refusee", it) }
    }
    fun unscan() { if (here) cl.stopDiscovery() }
    fun join(ref: String) {
        cl.requestConnection("joueur", ref.removePrefix("bt:"), life, ConnectionOptions.Builder().setConnectionType(ConnectionType.NON_DISRUPTIVE).setLowPower(false).build()).addOnFailureListener { Log.w(LanHost.TAG, "bluetooth : refus", it); failed(ref) }
    }
    fun stop() { if (here) { cl.stopAllEndpoints(); links.clear() } }
    private companion object { const val SERVICE = "com.demalet.blocaille" }
}
