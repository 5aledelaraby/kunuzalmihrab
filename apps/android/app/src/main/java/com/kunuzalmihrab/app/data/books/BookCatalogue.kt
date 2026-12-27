package com.kunuzalmihrab.app.data.books

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

/** One book as the catalogue describes it. No text here: the text is downloaded per book. */
data class BookRow(
    val slug: String,
    val titleAr: String,
    val titleEn: String,
    val pages: Int,
    val category: String,
    /** First pack of this book in the site's pack numbering. */
    val base: Int,
    /** How many packs the book spans. */
    val parts: Int,
    val volumes: Int,
    val authors: List<String>,
)

/** A shelf: the catalogue's own categories, in the catalogue's order. */
data class BookCategory(val slug: String, val nameAr: String, val nameEn: String)

/**
 * The library index. catalog.json ships inside the APK (about 97 KB) so the library opens with every
 * title, author and shelf available with no network at all. It is parsed once, off the main thread,
 * and kept in memory: 595 rows is a small object graph, and re-reading the file per screen would be
 * the only thing that could make the library slow.
 */
class BookCatalogue(private val context: Context) {

    private var loaded: List<BookRow>? = null
    private var shelves: List<BookCategory> = emptyList()

    suspend fun books(): List<BookRow> = withContext(Dispatchers.IO) {
        loaded ?: runCatching {
            val started = System.currentTimeMillis()
            val body = context.assets.open("books/catalog.json").bufferedReader().use { it.readText() }
            val root = JSONObject(body)
            val authors = authorMap(root.optJSONArray("authors"))
            val rows = root.getJSONArray("books")
            val list = (0 until rows.length()).map { index ->
                val row = rows.getJSONArray(index)
                BookRow(
                    slug = row.getString(0),
                    titleAr = row.getString(1),
                    titleEn = row.optString(2),
                    pages = row.optInt(3),
                    category = row.optString(4),
                    base = row.optInt(5),
                    parts = row.optInt(6),
                    volumes = row.optInt(7, 1),
                    authors = authors[index].orEmpty(),
                )
            }
            val subjects = root.optJSONArray("subjects")
            shelves = if (subjects == null) emptyList() else (0 until subjects.length()).map { index ->
                val row = subjects.getJSONArray(index)
                BookCategory(row.getString(0), row.getString(1), row.optString(2))
            }
            Log.i(TIMING_TAG, "library index parsed in ${System.currentTimeMillis() - started} ms, ${list.size} books")
            list
        }.getOrDefault(emptyList()).also { loaded = it }
    }

    fun categories(): List<BookCategory> = shelves

    /** The catalogue lists authors separately, each pointing at the book it belongs to. */
    private fun authorMap(array: JSONArray?): Map<Int, List<String>> {
        if (array == null) return emptyMap()
        val map = mutableMapOf<Int, MutableList<String>>()
        for (index in 0 until array.length()) {
            val row = array.optJSONArray(index) ?: continue
            val name = row.optString(0)
            val book = row.optInt(2, -1)
            if (name.isNotBlank() && book >= 0) map.getOrPut(book) { mutableListOf() }.add(name)
        }
        return map
    }

    companion object {
        /** The tag the capture workflow reads from logcat, so the timings are measured, not felt. */
        const val TIMING_TAG = "mihrab.timing"
    }
}
