package com.demalet.blocaille

import android.content.Context
import android.net.wifi.WifiManager
import android.util.Base64
import android.util.Log
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.InputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.security.MessageDigest
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.atomic.AtomicInteger
import kotlin.concurrent.thread

/** Un lien ouvert avec un autre téléphone, quel que soit le moyen. */
interface Wire {
    val via: String
    fun send(s: String)
    fun close()
}

/** WebSocket sur une prise déjà ouverte, des deux côtés (mask : côté client). Écrit à part pour ne jamais bloquer l'écran. */
class Socketed(private val s: Socket, private val input: InputStream, private val mask: Boolean, private val got: (String) -> Unit, private val gone: () -> Unit) : Wire {
    override val via = "lan"
    private val queue = LinkedBlockingQueue<ByteArray>()
    @Volatile private var over = false

    fun run() {
        thread(name = "envoi") {
            try { val out = s.getOutputStream(); while (!over) { val b = queue.take(); if (b.isEmpty()) break; out.write(b); out.flush() } } catch (_: Exception) { }
            try { s.close() } catch (_: Exception) { }
        }
        try {
            val d = DataInputStream(input); val whole = ByteArrayOutputStream()
            while (!over) {
                val a = d.readUnsignedByte(); val b = d.readUnsignedByte(); var n = (b and 127).toLong()
                if (n == 126L) n = d.readUnsignedShort().toLong() else if (n == 127L) n = d.readLong()
                if (n !in 0..MAX) break
                val key = if (b and 128 != 0) ByteArray(4).also { d.readFully(it) } else null
                val p = ByteArray(n.toInt()); d.readFully(p); if (key != null) for (i in p.indices) p[i] = (p[i].toInt() xor key[i and 3].toInt()).toByte()
                when (a and 15) {
                    0, 1, 2 -> { if (whole.size() + p.size > MAX) break; whole.write(p); if (a and 128 != 0) { got(whole.toString("UTF-8")); whole.reset() } }
                    8 -> break
                    9 -> queue.put(frame(10, p))
                }
            }
        } catch (_: Exception) { }
        val was = over; over = true; queue.put(ByteArray(0)); try { s.close() } catch (_: Exception) { }
        if (!was) gone()
    }
    override fun send(s: String) { if (!over) queue.put(frame(1, s.toByteArray())) }
    override fun close() { if (over) return; over = true; queue.put(frame(8, ByteArray(0))); queue.put(ByteArray(0)) }

    private fun frame(op: Int, p: ByteArray): ByteArray {
        val o = ByteArrayOutputStream(p.size + 14); o.write(128 or op); val m = if (mask) 128 else 0
        when { p.size < 126 -> o.write(m or p.size); p.size < 65536 -> { o.write(m or 126); o.write(p.size shr 8); o.write(p.size and 255) } else -> { o.write(m or 127); for (i in 7 downTo 0) o.write((p.size.toLong() shr (8 * i)).toInt() and 255) } }
        if (mask) { val k = ByteArray(4).also { java.util.Random().nextBytes(it) }; o.write(k); for (i in p.indices) o.write(p[i].toInt() xor k[i and 3].toInt()) } else o.write(p)
        return o.toByteArray()
    }
    private companion object { const val MAX = 262_144L }
}

private fun line(i: InputStream): String { val b = StringBuilder(); while (true) { val c = i.read(); if (c < 0 || c == 10) break; if (c != 13) b.append(c.toChar()); if (b.length > 4096) break }; return b.toString() }
private fun accept(key: String) = Base64.encodeToString(MessageDigest.getInstance("SHA-1").digest((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").toByteArray()), Base64.NO_WRAP)

/**
 * Le téléphone de l'hôte sert le jeu et la partie sur le Wi-Fi commun ou sur son partage de connexion, sans Internet :
 * un iPhone scanne le code et joue dans Safari. Il s'annonce aussi aux autres Android du réseau.
 */
class LanHost(private val ctx: Context, private val opened: (Wire) -> Unit, private val got: (Wire, String) -> Unit, private val gone: (Wire) -> Unit) {
    @Volatile var card = JSONObject()
    private val server = try { ServerSocket(PORT) } catch (_: Exception) { ServerSocket(0) }
    private val open = AtomicInteger()
    @Volatile private var over = false
    val port get() = server.localPort

    init {
        thread(name = "accueil") { while (!over) { val s = try { server.accept() } catch (_: Exception) { break }; if (open.get() > 40) { s.close(); continue }; thread(name = "visiteur") { open.incrementAndGet(); try { serve(s) } catch (e: Exception) { Log.d(TAG, "visiteur $e") } finally { open.decrementAndGet(); try { s.close() } catch (_: Exception) { } } } } }
        thread(name = "annonce") {
            try { DatagramSocket().use { u -> u.broadcast = true; while (!over) {
                val b = JSONObject(card.toString()).put("b", 1).put("port", port).toString().toByteArray()
                for (a in broadcasts()) try { u.send(DatagramPacket(b, b.size, a, CRY)) } catch (_: Exception) { }
                Thread.sleep(900)
            } } } catch (_: Exception) { }
        }
    }

    private fun serve(s: Socket) {
        s.tcpNoDelay = true; s.soTimeout = 15_000; val i = BufferedInputStream(s.getInputStream()); val ask = line(i).split(' '); val head = HashMap<String, String>()
        while (true) { val l = line(i); if (l.isEmpty() || head.size > 60) break; val k = l.indexOf(':'); if (k > 0) head[l.substring(0, k).lowercase()] = l.substring(k + 1).trim() }
        if (ask.size < 2 || ask[0] != "GET") return; val path = ask[1].substringBefore('?').removePrefix("/"); val out = s.getOutputStream(); val key = head["sec-websocket-key"]
        if (path == "ws" && key != null) {
            out.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept(key)}\r\n\r\n".toByteArray()); out.flush(); s.soTimeout = 0
            lateinit var w: Socketed; w = Socketed(s, i, false, { got(w, it) }, { gone(w) }); opened(w); w.run(); return
        }
        val name = path.ifEmpty { "index.html" }
        val body = if (name == "lan.json") card.toString().toByteArray() else try { if (".." in name) null else ctx.assets.open("web/$name").use { it.readBytes() } } catch (_: Exception) { null }
        if (body == null) out.write("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".toByteArray())
        else { out.write("HTTP/1.1 200 OK\r\nContent-Type: ${mime(name)}\r\nContent-Length: ${body.size}\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n".toByteArray()); out.write(body) }
        out.flush()
    }
    fun close() { over = true; try { server.close() } catch (_: Exception) { } }

    companion object {
        const val PORT = 8765; const val CRY = 47653; const val TAG = "Blocaille"
        fun mime(n: String) = when (n.substringAfterLast('.')) { "html" -> "text/html; charset=utf-8"; "js" -> "text/javascript; charset=utf-8"; "css" -> "text/css; charset=utf-8"; "json", "webmanifest" -> "application/json; charset=utf-8"; "png" -> "image/png"; "wav" -> "audio/wav"; "woff2" -> "font/woff2"; else -> "application/octet-stream" }
        private fun nets() = try { NetworkInterface.getNetworkInterfaces().toList().filter { it.isUp && !it.isLoopback && !it.isPointToPoint && Regex("^(wlan|swlan|ap|softap|eth|rndis|usb|bt-pan|p2p|wifi).*").matches(it.name) } } catch (_: Exception) { emptyList() }
        private fun broadcasts() = nets().flatMap { it.interfaceAddresses }.mapNotNull { it.broadcast } + InetAddress.getByName("255.255.255.255")
        /** Adresses de ce téléphone sur les réseaux locaux, partage de connexion compris. */
        fun addresses() = nets().sortedBy { if (it.name.startsWith("wlan")) 0 else 1 }.flatMap { it.inetAddresses.toList() }.filterIsInstance<Inet4Address>().filter { it.isSiteLocalAddress }.map { it.hostAddress!! }

        /** Rejoint l'hôte d'un autre Android. Rend le lien déjà ouvert ; run() se lance ensuite. */
        fun join(host: String, port: Int, got: (Wire, String) -> Unit, gone: (Wire) -> Unit): Socketed {
            val s = Socket(); s.tcpNoDelay = true; s.connect(InetSocketAddress(host, port), 4000); s.soTimeout = 5000
            val key = Base64.encodeToString(ByteArray(16).also { java.util.Random().nextBytes(it) }, Base64.NO_WRAP)
            s.getOutputStream().apply { write("GET /ws HTTP/1.1\r\nHost: $host:$port\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: $key\r\n\r\n".toByteArray()); flush() }
            val i = BufferedInputStream(s.getInputStream()); val ok = line(i).contains(" 101"); while (line(i).isNotEmpty()) { /* en-têtes */ }
            if (!ok) { s.close(); throw java.io.IOException("refus") }; s.soTimeout = 0
            lateinit var w: Socketed; w = Socketed(s, i, true, { got(w, it) }, { gone(w) }); return w
        }
    }
}

/** Écoute les annonces des parties sur le réseau local. */
class LanScan(ctx: Context, private val found: (JSONObject, String) -> Unit) {
    private val lock = (ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager)?.createMulticastLock("blocaille")
    private val u = DatagramSocket(null)
    init {
        try { lock?.acquire() } catch (_: Exception) { }
        thread(name = "ecoute") {
            try {
                u.reuseAddress = true; u.broadcast = true; u.bind(InetSocketAddress(LanHost.CRY)); val b = ByteArray(1024)
                while (true) { val p = DatagramPacket(b, b.size); u.receive(p); try { val o = JSONObject(String(p.data, 0, p.length)); if (o.optInt("b") == 1) found(o, "lan:${p.address.hostAddress}:${o.getInt("port")}") } catch (_: org.json.JSONException) { } }
            } catch (_: Exception) { }
        }
    }
    fun close() { u.close(); try { lock?.release() } catch (_: Exception) { } }
}
