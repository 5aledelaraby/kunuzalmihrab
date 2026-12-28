package com.kunuzalmihrab.app.data.content

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** One topic: his title, his category, and the verses his page lists for it. */
data class TopicItem(
    val slug: String,
    val title: String,
    val category: String,
    val refs: List<Pair<Int, Int>>,
)

/**
 * مواضيع القرآن: his 211 topics. The pages carry the verses in full; the app already holds the same
 * text in its own Quran, so only the references travel and the words are read from the book itself.
 */
class TopicsRepository(private val context: Context) {

    private var cache: List<TopicItem>? = null

    suspend fun all(): List<TopicItem> = withContext(Dispatchers.IO) {
        cache ?: runCatching {
            val rows = JSONObject(read()).getJSONArray("topics")
            (0 until rows.length()).map { index ->
                val row = rows.getJSONObject(index)
                val refs = row.getJSONArray("refs")
                TopicItem(
                    slug = row.getString("slug"),
                    title = row.getString("title"),
                    category = row.optString("category"),
                    refs = (0 until refs.length()).map { position ->
                        val ref = refs.getJSONArray(position)
                        ref.getInt(0) to ref.getInt(1)
                    },
                )
            }
        }.getOrDefault(emptyList()).also { cache = it }
    }

    suspend fun topic(slug: String): TopicItem? = all().firstOrNull { it.slug == slug }

    private fun read(): String =
        context.assets.open("content/topics.json").bufferedReader().use { it.readText() }
}
