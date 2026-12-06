package fr.japon.quickadd

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class WidgetService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory = Factory(applicationContext)
}

private sealed class Entry {
    data class Header(val text: String, val alert: Boolean = false) : Entry()
    data class Item(val o: JSONObject) : Entry()
    data class Info(val text: String) : Entry()
}

private class Factory(private val c: Context) : RemoteViewsService.RemoteViewsFactory {
    private var entries: List<Entry> = emptyList()

    override fun onCreate() {}
    override fun onDestroy() {}
    override fun getCount() = entries.size
    override fun getViewTypeCount() = 3
    override fun getItemId(position: Int) = position.toLong()
    override fun hasStableIds() = false
    override fun getLoadingView(): RemoteViews? = null

    /** Appelé hors du thread principal : on peut faire l'appel réseau ici. */
    override fun onDataSetChanged() {
        var info: String? = null
        val data: JSONObject? = try {
            Api.widget(c).also { Store.setCache(c, it.toString()) }
        } catch (e: Api.ApiException) {
            info = e.message
            null
        } catch (e: Exception) {
            val cached = Store.cache(c)?.let { runCatching { JSONObject(it) }.getOrNull() }
            info = if (cached != null) "Hors ligne · données de ${hour(cached.optString("updatedAt"))}" else "Hors ligne"
            cached
        }
        val list = mutableListOf<Entry>()
        info?.let { list += Entry.Info(it) }
        if (data != null) {
            // Deadlines dépassées : toujours tout en haut, quelle que soit la face.
            val late = data.optJSONArray("retard") ?: JSONArray()
            if (late.length() > 0) {
                list += Entry.Header("⚠ En retard (${late.length()})", true)
                for (i in 0 until late.length()) list += Entry.Item(late.getJSONObject(i))
            }
            val sections = if (Store.face(c) == 0) {
                listOf("Aujourd'hui" to "aujourdhui", "Inbox" to "inbox")
            } else {
                listOf("Urgent" to "urgent", "Deadlines (7 j)" to "deadlines")
            }
            for ((label, key) in sections) {
                val arr = data.optJSONArray(key) ?: JSONArray()
                list += Entry.Header("$label (${arr.length()})")
                for (i in 0 until arr.length()) list += Entry.Item(arr.getJSONObject(i))
            }
        }
        entries = list
    }

    private fun hour(iso: String): String = runCatching {
        val d = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).apply {
            timeZone = java.util.TimeZone.getTimeZone("UTC")
        }.parse(iso.take(19))
        SimpleDateFormat("HH:mm", Locale.FRANCE).format(d ?: Date())
    }.getOrDefault("?")

    override fun getViewAt(position: Int): RemoteViews {
        return when (val e = entries.getOrNull(position)) {
            is Entry.Header -> RemoteViews(c.packageName, R.layout.widget_header).apply {
                setTextViewText(R.id.header_text, e.text)
                setTextColor(R.id.header_text, Color.parseColor(if (e.alert) "#EF4444" else "#A1A1AA"))
            }
            is Entry.Info, null -> RemoteViews(c.packageName, R.layout.widget_header).apply {
                setTextViewText(R.id.header_text, (e as? Entry.Info)?.text ?: "")
                setTextColor(R.id.header_text, Color.parseColor("#F59E0B"))
            }
            is Entry.Item -> item(e.o)
        }
    }

    private fun item(o: JSONObject): RemoteViews {
        val rv = RemoteViews(c.packageName, R.layout.widget_item)
        val urgent = o.optBoolean("urgent")
        val important = o.optBoolean("important")
        rv.setTextViewText(R.id.item_title, o.optString("title"))

        val badge = when {
            urgent && important -> "U+I"
            urgent -> "U"
            important -> "I"
            else -> "·"
        }
        rv.setTextViewText(R.id.item_badge, badge)
        rv.setTextColor(
            R.id.item_badge,
            Color.parseColor(if (urgent) "#EF4444" else if (important) "#F59E0B" else "#71717A"),
        )

        val deadline = o.optString("deadline", "")
        if (deadline.length >= 10) {
            rv.setTextViewText(R.id.item_deadline, "${deadline.substring(8, 10)}/${deadline.substring(5, 7)}")
            rv.setTextColor(R.id.item_deadline, Color.parseColor(if (o.optBoolean("overdue")) "#EF4444" else "#A1A1AA"))
        } else {
            rv.setTextViewText(R.id.item_deadline, "")
        }

        fun fill(action: String) = Intent()
            .putExtra(ItemActivity.EXTRA_ACTION, action)
            .putExtra(ItemActivity.EXTRA_ID, o.optString("id"))
            .putExtra(ItemActivity.EXTRA_URL, o.optString("url"))
            .putExtra(ItemActivity.EXTRA_TITLE, o.optString("title"))
            .putExtra(ItemActivity.EXTRA_URGENT, urgent)
            .putExtra(ItemActivity.EXTRA_IMPORTANT, important)

        // Face 1 : la case coche « Fait ». Face 2 : la case ajoute / retire de « Aujourd'hui ».
        if (Store.face(c) == 0) {
            rv.setTextViewText(R.id.item_done, "☐")
            rv.setOnClickFillInIntent(R.id.item_done, fill(ItemActivity.ACTION_DONE))
        } else {
            val today = o.optBoolean("aujourdhui")
            rv.setTextViewText(R.id.item_done, if (today) "☑" else "☐")
            rv.setOnClickFillInIntent(
                R.id.item_done,
                fill(ItemActivity.ACTION_TODAY).putExtra(ItemActivity.EXTRA_TODAY, !today),
            )
        }
        rv.setOnClickFillInIntent(R.id.item_badge, fill(ItemActivity.ACTION_FLAGS))
        rv.setOnClickFillInIntent(R.id.item_title, fill(ItemActivity.ACTION_OPEN))
        return rv
    }
}
