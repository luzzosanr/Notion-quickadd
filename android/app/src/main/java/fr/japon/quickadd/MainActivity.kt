package fr.japon.quickadd

import android.os.Bundle
import com.google.androidbrowserhelper.trusted.LauncherActivity

/**
 * Ouvre la PWA en plein écran. Si l'appli est lancée par le QR code de configuration
 * (https://<hôte>/#code=XXXX), le code est aussi gardé pour le widget.
 */
class MainActivity : LauncherActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        intent?.data?.fragment?.let { fragment ->
            Regex("(?:^|&)code=([^&]+)").find(fragment)?.groupValues?.get(1)?.let { code ->
                Store.setCode(this, android.net.Uri.decode(code))
                WidgetProvider.refreshAll(this)
            }
        }
        super.onCreate(savedInstanceState)
    }
}
