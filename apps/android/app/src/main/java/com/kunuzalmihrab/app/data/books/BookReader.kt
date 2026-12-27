package com.kunuzalmihrab.app.data.books

import java.io.File
import java.util.zip.GZIPInputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray

/** One block of a book: its kind, and its text with the page markers already taken out. */
data class BookBlock(val kind: Char, val text: String)

/** One page of a book, and the printed page it starts at when the source says so. */
data class BookPage(val blocks: List<BookBlock>, val volume: Int = 0, val printed: Int = 0)

/**
 * Reads a downloaded book. A pack is a gzipped JSON list of pages, each page a list of blocks whose
 * first character is the kind: 1-5 a heading, p a paragraph, v a line of verse. Everything here runs
 * off the main thread, and only the packs of the book being opened are read.
 */
class BookReader {

    suspend fun pages(downloads: BookDownloads, book: BookRow): List<BookPage> =
        withContext(Dispatchers.IO) {
            val pages = mutableListOf<BookPage>()
            for (index in 0 until book.parts) {
                val file: File = downloads.downloadedPack(book, index)
                if (!file.exists()) continue
                runCatching {
                    val text = GZIPInputStream(file.inputStream()).bufferedReader().use { it.readText() }
                    val array = JSONArray(text)
                    for (p in 0 until array.length()) {
                        val blocks = array.optJSONArray(p) ?: continue
                        val parsed = mutableListOf<BookBlock>()
                        var volume = 0
                        var printed = 0
                        for (b in 0 until blocks.length()) {
                            val raw = blocks.optString(b)
                            if (raw.isEmpty()) continue
                            val marker = PAGE_MARK.find(raw)
                            if (marker != null && printed == 0) {
                                volume = marker.groupValues[1].toIntOrNull() ?: 0
                                printed = marker.groupValues[2].toIntOrNull() ?: 0
                            }
                            val cleaned = PAGE_MARK.replace(raw.drop(1), " ").trim()
                            if (cleaned.isNotEmpty()) parsed.add(BookBlock(raw.first(), cleaned))
                        }
                        if (parsed.isNotEmpty()) pages.add(BookPage(parsed, volume, printed))
                    }
                }
            }
            pages
        }

    private companion object {
        /** ⟦volume:page⟧ marks where a printed page begins, as the site writes it. */
        val PAGE_MARK = Regex("\u27E6(\\d+):(\\d+)\u27E7")
    }
}
