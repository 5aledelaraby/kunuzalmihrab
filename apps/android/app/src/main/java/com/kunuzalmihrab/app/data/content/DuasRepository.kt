package com.kunuzalmihrab.app.data.content

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** One verse of a du'a, exactly as the site prints it. */
data class DuaVerse(val surah: Int, val ayah: Int, val text: String)

/** One du'a from his own page: its name, his line about it, and the verses it is made of. */
data class DuaItem(
    val slug: String,
    val title: String,
    val intro: String,
    val verses: List<DuaVerse>,
)

/**
 * أدعية القرآن: the owner's thirty-four du'a pages, with the verses themselves. The app adds the
 * reading surface and a tap through to the reader; the words and the names are his.
 */
class DuasRepository(private val context: Context) {

    private var cache: List<DuaItem>? = null

    suspend fun all(): List<DuaItem> = withContext(Dispatchers.IO) {
        cache ?: runCatching {
            val rows = JSONObject(read()).getJSONArray("duas")
            (0 until rows.length()).map { index ->
                val row = rows.getJSONObject(index)
                val verses = row.getJSONArray("verses")
                DuaItem(
                    slug = row.getString("slug"),
                    title = row.getString("title"),
                    intro = row.optString("intro"),
                    verses = (0 until verses.length()).map { position ->
                        val verse = verses.getJSONObject(position)
                        DuaVerse(
                            surah = verse.getInt("surah"),
                            ayah = verse.getInt("ayah"),
                            text = verse.getString("text"),
                        )
                    },
                )
            }
        }.getOrDefault(emptyList()).also { cache = it }
    }

    suspend fun dua(slug: String): DuaItem? = all().firstOrNull { it.slug == slug }

    private fun read(): String =
        context.assets.open("content/duas.json").bufferedReader().use { it.readText() }
}
