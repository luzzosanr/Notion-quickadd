package fr.japon.quickadd

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews

/** Widget à 2 faces : Aujourd'hui / Inbox et Urgent / Deadlines. */
class WidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        for (id in ids) manager.updateAppWidget(id, views(context, id))
        manager.notifyAppWidgetViewDataChanged(ids, R.id.list)
    }

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            ACTION_TOGGLE -> {
                Store.toggleFace(context)
                // Mise à jour ciblée du titre (la mise à jour complète ne le rafraîchissait pas toujours).
                val manager = AppWidgetManager.getInstance(context)
                val ids = manager.getAppWidgetIds(ComponentName(context, WidgetProvider::class.java))
                val title = RemoteViews(context.packageName, R.layout.widget)
                title.setTextViewText(R.id.face_title, faceTitle(context))
                manager.partiallyUpdateAppWidget(ids, title)
                refreshAll(context)
            }
            ACTION_REFRESH -> refreshAll(context)
            else -> super.onReceive(context, intent)
        }
    }

    companion object {
        const val ACTION_TOGGLE = "fr.japon.quickadd.TOGGLE"
        const val ACTION_REFRESH = "fr.japon.quickadd.REFRESH"
        const val PLANIFIER_URL = "https://www.notion.so/42e7e5d955968147b824d961000fb136"

        fun faceTitle(c: Context) = if (Store.face(c) == 0) "Aujourd'hui · Inbox" else "Urgent · Deadlines"

        fun refreshAll(c: Context) {
            val manager = AppWidgetManager.getInstance(c)
            val ids = manager.getAppWidgetIds(ComponentName(c, WidgetProvider::class.java))
            if (ids.isEmpty()) return
            for (id in ids) manager.updateAppWidget(id, views(c, id))
            manager.notifyAppWidgetViewDataChanged(ids, R.id.list)
        }

        private fun broadcast(c: Context, action: String, req: Int) = PendingIntent.getBroadcast(
            c, req, Intent(c, WidgetProvider::class.java).setAction(action),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        private fun view(c: Context, url: String, req: Int): PendingIntent {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            return PendingIntent.getActivity(c, req, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        }

        fun views(c: Context, widgetId: Int): RemoteViews {
            val rv = RemoteViews(c.packageName, R.layout.widget)
            rv.setTextViewText(R.id.face_title, faceTitle(c))

            val service = Intent(c, WidgetService::class.java)
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId)
            service.data = Uri.parse(service.toUri(Intent.URI_INTENT_SCHEME))
            rv.setRemoteAdapter(R.id.list, service)
            rv.setEmptyView(R.id.list, R.id.empty)

            rv.setOnClickPendingIntent(R.id.btn_toggle, broadcast(c, ACTION_TOGGLE, 1))
            rv.setOnClickPendingIntent(R.id.face_title, broadcast(c, ACTION_TOGGLE, 2))
            rv.setOnClickPendingIntent(R.id.btn_refresh, broadcast(c, ACTION_REFRESH, 3))
            rv.setOnClickPendingIntent(
                R.id.btn_add,
                PendingIntent.getActivity(
                    c, 4,
                    Intent(c, QuickAddActivity::class.java).putExtra("tab", "task").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                ),
            )
            rv.setOnClickPendingIntent(R.id.btn_notion, view(c, PLANIFIER_URL, 5))

            // Modèle des clics sur les lignes : complété par chaque ligne (ouvrir / Fait / pastille U-I).
            val template = Intent(c, ItemActivity::class.java)
            rv.setPendingIntentTemplate(
                R.id.list,
                PendingIntent.getActivity(c, 6, template, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE),
            )
            return rv
        }
    }
}
