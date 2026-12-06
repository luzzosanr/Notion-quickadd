package fr.japon.quickadd

import android.content.Context
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** Appels à l'API de la PWA (la clé Notion reste sur le serveur). À appeler hors du thread principal. */
object Api {
    private val base = "https://${BuildConfig.WEB_HOST}"

    class ApiException(val status: Int, message: String) : Exception(message)

    private fun open(c: Context, path: String, method: String): HttpURLConnection {
        val code = Store.code(c) ?: throw ApiException(401, "Pas de code d'accès : scanne le QR de configuration")
        return (URL(base + path).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 10_000
            readTimeout = 20_000
            setRequestProperty("x-access-code", code)
            setRequestProperty("accept", "application/json")
        }
    }

    private fun read(conn: HttpURLConnection): JSONObject {
        val status = conn.responseCode
        val stream = if (status in 200..299) conn.inputStream else conn.errorStream
        val text = stream?.bufferedReader()?.use { it.readText() } ?: "{}"
        val json = runCatching { JSONObject(text) }.getOrDefault(JSONObject())
        if (status !in 200..299) throw ApiException(status, json.optString("error", "Erreur $status"))
        return json
    }

    fun widget(c: Context): JSONObject = open(c, "/api/widget", "GET").let { read(it) }

    fun update(c: Context, body: JSONObject): JSONObject {
        val conn = open(c, "/api/widget", "POST")
        conn.doOutput = true
        conn.setRequestProperty("content-type", "application/json")
        conn.outputStream.use { it.write(body.toString().toByteArray()) }
        return read(conn)
    }
}
