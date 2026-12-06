package fr.japon.quickadd

import android.content.Context

/** Préférences locales : code d'accès, face du widget, dernières données (pour le hors ligne). */
object Store {
    private fun prefs(c: Context) = c.getSharedPreferences("quickadd", Context.MODE_PRIVATE)

    fun code(c: Context): String? = prefs(c).getString("code", null)
    fun setCode(c: Context, code: String) = prefs(c).edit().putString("code", code).apply()

    /** 0 = Aujourd'hui / Inbox, 1 = Urgent / Deadlines. */
    fun face(c: Context): Int = prefs(c).getInt("face", 0)
    fun toggleFace(c: Context) { prefs(c).edit().putInt("face", 1 - face(c)).commit() }

    fun cache(c: Context): String? = prefs(c).getString("cache", null)
    fun setCache(c: Context, json: String) = prefs(c).edit().putString("cache", json).apply()
}
