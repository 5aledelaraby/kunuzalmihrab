package com.kunuzalmihrab.app.data.books

import android.content.Context
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withContext

/** How far one book's download has got. */
data class BookDownloadState(
    val slug: String,
    val packsDone: Int,
    val packsTotal: Int,
    val bytes: Long,
    val running: Boolean = false,
    val failed: Boolean = false,
) {
    val fraction: Float
        get() = if (packsTotal <= 0) 0f else (packsDone.toFloat() / packsTotal).coerceIn(0f, 1f)
}

/**
 * The text of a book, fetched from the site one pack at a time. The index ships in the app; the text
 * does not, because 390 MB of books he may never open is not something to force on a phone.
 *
 * A pack that is already on disk is never fetched again, and a pack that was interrupted resumes
 * from where it stopped, so a dropped connection costs the bytes it lost and nothing more.
 */
class BookDownloads(private val context: Context) {

    private val _states = MutableStateFlow<Map<String, BookDownloadState>>(emptyMap())
    val states: StateFlow<Map<String, BookDownloadState>> = _states

    private fun packFile(pack: Int): File = File(File(context.filesDir, "books/t"), "$pack.bin")

    private fun contentsFile(shelf: Int): File = File(File(context.filesDir, "books/c"), "$shelf.bin")

    fun isDownloaded(book: BookRow): Boolean =
        (0 until book.parts).all { packFile(book.base + it).exists() } && contentsFile(book.shelf).exists()

    fun downloadedPack(book: BookRow, index: Int): File = packFile(book.base + index)

    /** The table of contents file for a shelf, downloaded if it is not there yet. */
    suspend fun contents(book: BookRow): File? = withContext(Dispatchers.IO) {
        val target = contentsFile(book.shelf)
        if (target.exists()) return@withContext target
        runCatching {
            fetch("https://kunuzalmihrab.com/data/books/c/${book.shelf}.bin", target)
            target
        }.getOrNull()
    }

    suspend fun download(book: BookRow): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            update(book.slug) { it.copy(running = true, failed = false, packsTotal = book.parts) }
            var done = 0
            var bytes = 0L
            for (index in 0 until book.parts) {
                val pack = book.base + index
                val target = packFile(pack)
                if (!target.exists()) {
                    fetch("https://kunuzalmihrab.com/data/books/t/$pack.bin", target)
                }
                done += 1
                bytes += target.length()
                update(book.slug) {
                    it.copy(packsDone = done, bytes = bytes, packsTotal = book.parts, running = true)
                }
            }
            contents(book)
            update(book.slug) {
                it.copy(packsDone = book.parts, running = false, failed = false, bytes = bytes)
            }
        }.onFailure {
            update(book.slug) { it.copy(running = false, failed = true) }
        }.map { }
    }

    private fun update(slug: String, change: (BookDownloadState) -> BookDownloadState) {
        _states.value = _states.value.toMutableMap().apply {
            put(slug, change(get(slug) ?: BookDownloadState(slug, 0, 0, 0)))
        }
    }

    /**
     * One file, with a Range request when a partial one is already there, written to a .part name and
     * renamed only when it is whole: a half file never looks like a finished one.
     */
    private fun fetch(url: String, target: File) {
        target.parentFile?.mkdirs()
        val partial = File(target.path + ".part")
        val already = if (partial.exists()) partial.length() else 0L
        val connection = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 20_000
            readTimeout = 30_000
            if (already > 0) setRequestProperty("Range", "bytes=$already-")
        }
        connection.connect()
        val resuming = connection.responseCode == HttpURLConnection.HTTP_PARTIAL
        connection.inputStream.use { input ->
            java.io.FileOutputStream(partial, resuming).use { output -> input.copyTo(output) }
        }
        connection.disconnect()
        if (target.exists()) target.delete()
        if (!partial.renameTo(target)) {
            partial.copyTo(target, overwrite = true)
            partial.delete()
        }
    }
}
