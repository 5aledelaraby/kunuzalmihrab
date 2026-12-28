package com.kunuzalmihrab.app.data.content

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** A chapter in one of the library's books where a topic is treated. */
data class TopicChapter(
    val bookSlug: String,
    val chapter: Int,
    val chapterTitle: String,
    val bookTitle: String,
)

/** A hadith chapter that carries the topic. */
data class TopicHadith(val collection: String, val book: Int, val label: String)

/** One encyclopedia topic: the Quran topic it points at, and where it is treated in the books. */
data class EncyclopediaTopic(
    val slug: String,
    val title: String,
    val quranTopic: String,
    val chapters: List<TopicChapter>,
    val hadith: List<TopicHadith>,
)

/** One category of his encyclopedia, with its topics in his order. */
data class EncyclopediaCategory(
    val id: String,
    val title: String,
    val topics: List<EncyclopediaTopic>,
)

/**
 * الموسوعة: his encyclopedia's own pointers. It carries no text of its own — the verses are read from
 * the app's Quran, the hadith from its collections, and the chapters from the library's books.
 */
class EncyclopediaRepository(private val context: Context) {

    private var cache: List<EncyclopediaCategory>? = null

    suspend fun categories(): List<EncyclopediaCategory> = withContext(Dispatchers.IO) {
        cache ?: runCatching {
            val rows = JSONObject(read()).getJSONArray("categories")
            (0 until rows.length()).map { index ->
                val row = rows.getJSONObject(index)
                val topics = row.getJSONArray("topics")
                EncyclopediaCategory(
                    id = row.getString("id"),
                    title = row.getString("title"),
                    topics = (0 until topics.length()).map { position ->
                        val topic = topics.getJSONObject(position)
                        val chapters = topic.optJSONArray("books")
                        val hadith = topic.optJSONArray("hadith")
                        EncyclopediaTopic(
                            slug = topic.getString("slug"),
                            title = topic.getString("title"),
                            quranTopic = topic.optString("quranTopic"),
                            chapters = if (chapters == null) emptyList() else (0 until chapters.length()).map {
                                val chapter = chapters.getJSONObject(it)
                                TopicChapter(
                                    bookSlug = chapter.getString("slug"),
                                    chapter = chapter.optInt("chapter"),
                                    chapterTitle = chapter.optString("chapterTitle"),
                                    bookTitle = chapter.optString("bookTitle"),
                                )
                            },
                            hadith = if (hadith == null) emptyList() else (0 until hadith.length()).map {
                                val item = hadith.getJSONObject(it)
                                TopicHadith(
                                    collection = item.getString("collection"),
                                    book = item.optInt("book"),
                                    label = item.optString("label"),
                                )
                            },
                        )
                    },
                )
            }
        }.getOrDefault(emptyList()).also { cache = it }
    }

    suspend fun topic(slug: String): EncyclopediaTopic? =
        categories().flatMap { it.topics }.firstOrNull { it.slug == slug }

    private fun read(): String =
        context.assets.open("content/encyclopedia.json").bufferedReader().use { it.readText() }
}
