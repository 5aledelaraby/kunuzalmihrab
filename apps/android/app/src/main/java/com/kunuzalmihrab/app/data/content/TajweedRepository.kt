package com.kunuzalmihrab.app.data.content

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** One tajweed lesson, exactly as the site's own page states it. */
data class TajweedLesson(
    val slug: String,
    val number: String,
    val title: String,
    val summary: String,
    val body: List<String>,
    val matn: List<String>,
    val source: String,
)

/**
 * The tajweed lessons, taken from the owner's own site and shipped in the APK. The text is his, not
 * written here: the extraction keeps the page's own lines and the screen shows the source address at
 * the bottom of every lesson.
 */
class TajweedRepository(private val context: Context) {

    private var cache: List<TajweedLesson>? = null

    suspend fun lessons(): List<TajweedLesson> = withContext(Dispatchers.IO) {
        cache ?: runCatching {
            val body = context.assets.open("content/tajweed.json").bufferedReader().use { it.readText() }
            val root = JSONObject(body)
            val rows = root.getJSONArray("lessons")
            (0 until rows.length()).map { index ->
                val row = rows.getJSONObject(index)
                fun list(name: String): List<String> {
                    val array = row.optJSONArray(name) ?: return emptyList()
                    return (0 until array.length()).map { array.getString(it) }
                }
                TajweedLesson(
                    slug = row.getString("slug"),
                    number = row.optString("number"),
                    title = row.getString("title"),
                    summary = row.optString("summary"),
                    body = list("body"),
                    matn = list("matn"),
                    source = row.optString("source"),
                )
            }
        }.getOrDefault(emptyList()).also { cache = it }
    }
}
