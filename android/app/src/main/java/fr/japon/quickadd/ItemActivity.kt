package fr.japon.quickadd

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.LinearLayout
import android.widget.CheckBox
import android.content.res.ColorStateList
import android.graphics.Color
import android.widget.Toast
import org.json.JSONObject

/**
 * Actions sur une ligne du widget.
 * - OPEN : ouvre la tâche dans l'appli Notion.
 * - DONE : coche Fait.
 * - TODAY : ajoute / retire de « Aujourd'hui ».
 * - FLAGS : fenêtre Urgent / Important ; rien ne change avant « Valider ».
 */
class ItemActivity : Activity() {

    companion object {
        const val EXTRA_ACTION = "action"
        const val EXTRA_ID = "id"
        const val EXTRA_URL = "url"
        const val EXTRA_TITLE = "title"
        const val EXTRA_URGENT = "urgent"
        const val EXTRA_IMPORTANT = "important"
        const val ACTION_OPEN = "open"
        const val ACTION_DONE = "done"
        const val ACTION_FLAGS = "flags"
        const val ACTION_TODAY = "today"
        const val EXTRA_TODAY = "today_value"
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val id = intent.getStringExtra(EXTRA_ID) ?: return finish()
        when (intent.getStringExtra(EXTRA_ACTION)) {
            ACTION_OPEN -> {
                val url = intent.getStringExtra(EXTRA_URL) ?: return finish()
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                finish()
            }
            ACTION_DONE -> send(JSONObject().put("id", id).put("fait", true), "Fait ✓")
            ACTION_FLAGS -> flagsDialog(id)
            ACTION_TODAY -> {
                val value = intent.getBooleanExtra(EXTRA_TODAY, true)
                send(JSONObject().put("id", id).put("aujourdhui", value), if (value) "Ajouté à aujourd'hui ✓" else "Retiré d'aujourd'hui")
            }
            else -> finish()
        }
    }

    private fun flagsDialog(id: String) {
        val pad = (16 * resources.displayMetrics.density).toInt()
        val builder = AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
        // Les cases sont créées avec le thème de la fenêtre (sinon elles sont invisibles sur fond sombre).
        val ctx = builder.context
        fun box(label: String, checked: Boolean) = CheckBox(ctx).apply {
            text = label
            textSize = 18f
            isChecked = checked
            setTextColor(Color.WHITE)
            buttonTintList = ColorStateList.valueOf(Color.parseColor(if (label == "Urgent") "#EF4444" else "#F59E0B"))
            setPadding(pad / 2, pad / 2, 0, pad / 2)
        }
        val urgent = box("Urgent", intent.getBooleanExtra(EXTRA_URGENT, false))
        val important = box("Important", intent.getBooleanExtra(EXTRA_IMPORTANT, false))
        val box = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad * 2, pad, pad * 2, 0)
            addView(urgent)
            addView(important)
        }
        builder
            .setTitle(intent.getStringExtra(EXTRA_TITLE))
            .setView(box)
            .setNegativeButton("Annuler") { _, _ -> finish() }
            .setPositiveButton("Valider") { _, _ ->
                send(
                    JSONObject().put("id", id).put("urgent", urgent.isChecked).put("important", important.isChecked),
                    "Modifié ✓",
                )
            }
            .setOnCancelListener { finish() }
            .show()
    }

    private fun send(body: JSONObject, okMessage: String) {
        val app = applicationContext
        Thread {
            val msg = try {
                Api.update(app, body)
                okMessage
            } catch (e: Exception) {
                e.message ?: "Erreur réseau"
            }
            runOnUiThread {
                Toast.makeText(app, msg, Toast.LENGTH_SHORT).show()
                WidgetProvider.refreshAll(app)
                finish()
            }
        }.start()
    }
}
