package com.kunuzalmihrab.app.data.books

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** One book as the catalogue describes it. No text here: the text is downloaded per book. */
data class BookRow(
    val slug: String,
    val titleAr: String,
    val titleEn: String,
    /**
     * Printed pages, when the source actually knows them. The catalogue's own number is 161 for a
     * whole shelf of books of very different lengths, so it is not a page count and is not used; a
     * book's real page count is counted from its own files once they are downloaded.
     */
    val pages: Int?,
    val category: String,
    /** First pack of this book in the site's pack numbering. */
    val base: Int,
    /** How many packs the book spans. */
    val parts: Int,
    val volumes: Int,
    val authors: List<String>,
    /** Which contents file the book's table of contents lives in: one file holds several books. */
    val shelf: Int,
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
            val manifest = manifestFields()
            val rows = root.getJSONArray("books")
            val list = (0 until rows.length()).map { index ->
                val row = rows.getJSONArray(index)
                BookRow(
                    slug = row.getString(0),
                    titleAr = row.getString(1),
                    titleEn = row.optString(2),
                    pages = null,
                    category = row.optString(4),
                    base = row.optInt(5),
                    parts = row.optInt(6),
                    volumes = row.optInt(7, 1),
                    authors = manifest[row.getString(0)]?.first.orEmpty(),
                    shelf = manifest[row.getString(0)]?.second ?: 0,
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

    suspend fun book(slug: String): BookRow? = books().firstOrNull { it.slug == slug }

    /**
     * Authors come from the manifest, which carries each book's edition line with the author first.
     * The catalogue's own authors array has a third value that is not a book index, and guessing at
     * it is how a library ends up showing the wrong name against the wrong book.
     */
    private fun manifestFields(): Map<String, Pair<List<String>, Int>> = runCatching {
        val body = context.assets.open("books/manifest.json").bufferedReader().use { it.readText() }
        val books = JSONObject(body).getJSONObject("books")
        books.keys().asSequence().associateWith { slug ->
            val entry = books.optJSONObject(slug)
            val edition = entry?.optJSONArray("edition")
            val author = edition?.optString(0).orEmpty().trim()
            val authors = if (author.isEmpty()) emptyList() else listOf(author)
            authors to (entry?.optInt("shelf", 0) ?: 0)
        }
    }.getOrDefault(emptyMap())

    companion object {
        /** The tag the capture workflow reads from logcat, so the timings are measured, not felt. */
        const val TIMING_TAG = "mihrab.timing"
    }
}
