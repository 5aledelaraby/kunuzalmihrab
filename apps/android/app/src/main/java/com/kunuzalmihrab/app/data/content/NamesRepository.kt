package com.kunuzalmihrab.app.data.content

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** One of the ninety-nine names, as the owner's own page gives it. */
data class DivineName(val number: Int, val arabic: String, val latin: String, val meaning: String)

/**
 * أسماء الله الحسنى: the ninety-nine names taken from the site's own page, with its own Latin
 * spellings and meanings. The app carries the text and credits the page; it does not gloss the names
 * itself.
 */
class NamesRepository(private val context: Context) {

    private var cache: List<DivineName>? = null

    suspend fun names(): List<DivineName> = withContext(Dispatchers.IO) {
        cache ?: runCatching {
            val body = context.assets.open("content/names.json").bufferedReader().use { it.readText() }
            val rows = JSONObject(body).getJSONArray("names")
            (0 until rows.length()).map { index ->
                val row = rows.getJSONObject(index)
                DivineName(
                    number = row.getInt("n"),
                    arabic = row.getString("ar"),
                    latin = row.optString("latin"),
                    meaning = row.optString("meaning"),
                )
            }
        }.getOrDefault(emptyList()).also { cache = it }
    }
}
