package com.kunuzalmihrab.app.data.content

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

/** One sajdah verse: the words, and the owner's tafsir under them. */
data class SajdahVerse(
    val surah: Int,
    val ayah: Int,
    val text: String,
    val tafsir: String,
    val tafsirName: String,
)

/** One attribution row: what the site took, from where, and when it was fetched. */
data class SourceRow(val label: String, val url: String, val date: String)

/** One block of the sources page. */
data class SourceSection(
    val title: String,
    val notes: List<Pair<String, String>>,
    val rows: List<SourceRow>,
)

/**
 * السجدات and المصادر: both are the owner's own pages, carried in as data. Nothing here is written by
 * the app; the words, the tafsir and the attributions are his.
 */
class AttributionRepository(private val context: Context) {

    private var sajdahCache: List<SajdahVerse>? = null
    private var sourcesCache: Pair<String, List<SourceSection>>? = null

    suspend fun sajdah(): List<SajdahVerse> = withContext(Dispatchers.IO) {
        sajdahCache ?: runCatching {
            val rows = JSONObject(read("content/sajdah.json")).getJSONArray("sajdah")
            (0 until rows.length()).map { index ->
                val row = rows.getJSONObject(index)
                SajdahVerse(
                    surah = row.getInt("surah"),
                    ayah = row.getInt("ayah"),
                    text = row.getString("text"),
                    tafsir = row.optString("tafsir"),
                    tafsirName = row.optString("tafsirName"),
                )
            }
        }.getOrDefault(emptyList()).also { sajdahCache = it }
    }

    suspend fun sources(): Pair<String, List<SourceSection>> = withContext(Dispatchers.IO) {
        sourcesCache ?: runCatching {
            val root = JSONObject(read("content/sources.json"))
            val sections = root.getJSONArray("sections")
            val parsed = (0 until sections.length()).map { index ->
                val section = sections.getJSONObject(index)
                val notes = section.optJSONArray("notes") ?: JSONArray()
                val rows = section.optJSONArray("rows") ?: JSONArray()
                SourceSection(
                    title = section.getString("title"),
                    notes = (0 until notes.length()).map { position ->
                        val note = notes.getJSONObject(position)
                        note.getString("title") to note.optString("body")
                    },
                    rows = (0 until rows.length()).map { position ->
                        val row = rows.getJSONObject(position)
                        SourceRow(
                            label = row.getString("label"),
                            url = row.optString("url"),
                            date = row.optString("date"),
                        )
                    },
                )
            }
            root.optString("intro") to parsed
        }.getOrDefault("" to emptyList()).also { sourcesCache = it }
    }

    private fun read(path: String): String =
        context.assets.open(path).bufferedReader().use { it.readText() }
}
