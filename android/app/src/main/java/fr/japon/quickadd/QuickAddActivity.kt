package fr.japon.quickadd

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.view.Gravity
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONArray
import org.json.JSONObject

/**
 * Saisie en « pop-up » : une fenêtre flottante par-dessus l'écran en cours, qui affiche
 * l'écran de saisie de la PWA. Elle se ferme toute seule après un envoi réussi ;
 * en cas d'erreur elle reste ouverte avec le message.
 * Sert aussi aux 3 entrées du menu Partager (le nom de l'alias choisit l'onglet).
 */
class QuickAddActivity : Activity() {

    private lateinit var web: WebView
    private var sharedPayload: String = "null"
    private var fileCallback: ValueCallback<Array<Uri>>? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)

        val tab = tabFor(intent)
        sharedPayload = readShared(intent)

        web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.addJavascriptInterface(Bridge(), "QuickAddNative")
        web.webViewClient = object : WebViewClient() {
            // Les liens vers d'autres sites (ex. Notion) s'ouvrent hors du pop-up.
            override fun shouldOverrideUrlLoading(view: WebView, url: String): Boolean {
                if (Uri.parse(url).host == BuildConfig.WEB_HOST) return false
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams,
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                return runCatching { startActivityForResult(params.createIntent(), 42); true }.getOrElse {
                    fileCallback = null
                    false
                }
            }
        }
        setContentView(web)
        window.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, (resources.displayMetrics.heightPixels * 0.85).toInt())
        window.setGravity(Gravity.BOTTOM)

        val code = Store.code(this)
        val hash = if (code != null) "#code=" + Uri.encode(code) else ""
        web.loadUrl("https://${BuildConfig.WEB_HOST}/?tab=$tab&popup=1$hash")
    }

    @Deprecated("API Activity classique")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == 42) {
            fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
            fileCallback = null
        }
    }

    @Deprecated("API Activity classique")
    override fun onBackPressed() {
        finish()
    }

    private fun tabFor(i: Intent): String {
        val name = i.component?.className ?: ""
        return when {
            name.endsWith("ShareNote") -> "note"
            name.endsWith("ShareIdea") -> "idea"
            else -> i.getStringExtra("tab") ?: "task"
        }
    }

    /** Contenu partagé → JSON { text, files: [{ name, type, b64 }] } transmis à la page. */
    private fun readShared(i: Intent): String {
        if (i.action != Intent.ACTION_SEND && i.action != Intent.ACTION_SEND_MULTIPLE) return "null"
        val text = listOfNotNull(
            i.getStringExtra(Intent.EXTRA_SUBJECT),
            i.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString(),
        ).filter { it.isNotBlank() }.distinct().joinToString("\n")

        val uris = mutableListOf<Uri>()
        if (i.action == Intent.ACTION_SEND) {
            streamExtra(i)?.let { uris += it }
        } else {
            streamListExtra(i)?.let { uris += it }
        }
        val files = JSONArray()
        for (uri in uris) {
            runCatching {
                val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return@runCatching
                val type = contentResolver.getType(uri) ?: "application/octet-stream"
                val name = uri.lastPathSegment?.substringAfterLast('/')?.takeIf { it.contains('.') }
                    ?: ("partage." + (type.substringAfter('/').substringBefore(';')))
                files.put(JSONObject().put("name", name).put("type", type).put("b64", Base64.encodeToString(bytes, Base64.NO_WRAP)))
            }
        }
        return JSONObject().put("text", text).put("files", files).toString()
    }

    @Suppress("DEPRECATION")
    private fun streamExtra(i: Intent): Uri? =
        if (Build.VERSION.SDK_INT >= 33) i.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
        else i.getParcelableExtra(Intent.EXTRA_STREAM)

    @Suppress("DEPRECATION")
    private fun streamListExtra(i: Intent): List<Uri>? =
        if (Build.VERSION.SDK_INT >= 33) i.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java)
        else i.getParcelableArrayListExtra(Intent.EXTRA_STREAM)

    /** Pont appelé par la page (window.QuickAddNative). */
    inner class Bridge {
        @JavascriptInterface
        fun close() = runOnUiThread {
            WidgetProvider.refreshAll(this@QuickAddActivity)
            finish()
        }

        @JavascriptInterface
        fun setCode(code: String) {
            Store.setCode(this@QuickAddActivity, code)
            runOnUiThread { WidgetProvider.refreshAll(this@QuickAddActivity) }
        }

        @JavascriptInterface
        fun sharedPayload(): String = sharedPayload.also { sharedPayload = "null" }
    }
}
