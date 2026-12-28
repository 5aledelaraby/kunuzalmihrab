package com.kunuzalmihrab.app.data.content

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** One dhikr as the site's own page prints it, with its source and how many times it is said. */
data class Dhikr(
    val title: String,
    val text: String,
    val source: String,
    val count: Int,
)

/** One page of the site's adhkar: أذكار الصباح, أذكار النوم, and the rest. */
data class DhikrCategory(
    val slug: String,
    val title: String,
    val source: String,
    val items: List<Dhikr>,
)

/**
 * الأذكار: the owner's own pages, carried into the app with their hadith references and their
 * repetition counts. The app adds the counter and the reading surface; the words are his.
 */
class AdhkarRepository(private val context: Context) {

    private var cache: List<DhikrCategory>? = null

    suspend fun categories(): List<DhikrCategory> = withContext(Dispatchers.IO) {
        cache ?: runCatching {
            val body = context.assets.open("content/adhkar.json").bufferedReader().use { it.readText() }
            val rows = JSONObject(body).getJSONArray("categories")
            (0 until rows.length()).map { index ->
                val row = rows.getJSONObject(index)
                val items = row.getJSONArray("items")
                DhikrCategory(
                    slug = row.getString("slug"),
                    title = row.getString("title"),
                    source = row.optString("source"),
                    items = (0 until items.length()).map { position ->
                        val item = items.getJSONObject(position)
                        Dhikr(
                            title = item.getString("title"),
                            text = item.getString("text"),
                            source = item.optString("source"),
                            count = item.optInt("count", 1),
                        )
                    },
                )
            }
        }.getOrDefault(emptyList()).also { cache = it }
    }
}
