package com.kunuzalmihrab.app.data.content

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** One verse of a story, with the owner's tafsir under it. */
data class StoryVerse(val surah: Int, val ayah: Int, val text: String, val tafsir: String)

/** One story: his title, his summary, and the verses it is told through. */
data class Story(val slug: String, val title: String, val summary: String, val verses: List<StoryVerse>)

/**
 * قصص القرآن: his thirty-four stories, each with the verses it is built from and the tafsir he shows
 * with them. The app only gives them a place to be read.
 */
class StoriesRepository(private val context: Context) {

    private var cache: List<Story>? = null

    suspend fun all(): List<Story> = withContext(Dispatchers.IO) {
        cache ?: runCatching {
            val rows = JSONObject(read()).getJSONArray("stories")
            (0 until rows.length()).map { index ->
                val row = rows.getJSONObject(index)
                val verses = row.getJSONArray("verses")
                Story(
                    slug = row.getString("slug"),
                    title = row.getString("title"),
                    summary = row.optString("summary"),
                    verses = (0 until verses.length()).map { position ->
                        val verse = verses.getJSONObject(position)
                        StoryVerse(
                            surah = verse.getInt("surah"),
                            ayah = verse.getInt("ayah"),
                            text = verse.getString("text"),
                            tafsir = verse.optString("tafsir"),
                        )
                    },
                )
            }
        }.getOrDefault(emptyList()).also { cache = it }
    }

    suspend fun story(slug: String): Story? = all().firstOrNull { it.slug == slug }

    private fun read(): String =
        context.assets.open("content/stories.json").bufferedReader().use { it.readText() }
}
