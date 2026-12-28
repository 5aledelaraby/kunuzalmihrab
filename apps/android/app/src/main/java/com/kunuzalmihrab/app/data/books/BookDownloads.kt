package com.kunuzalmihrab.app.data.books

import android.content.Context
import android.util.Log
import org.json.JSONObject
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

    private companion object {
        const val TAG = "mihrab.books"
    }

    private val _states = MutableStateFlow<Map<String, BookDownloadState>>(emptyMap())
    val states: StateFlow<Map<String, BookDownloadState>> = _states

    /** The whole library, downloaded in order, resumable because every pack already there is skipped. */
    data class LibraryState(
        val booksDone: Int = 0,
        val booksTotal: Int = 0,
        val bytes: Long = 0,
        val running: Boolean = false,
        val failed: Boolean = false,
        val finished: Boolean = false,
    )

    private val _library = MutableStateFlow(LibraryState())
    val library: StateFlow<LibraryState> = _library

    /** How much space the downloaded books take. */
    fun usedBytes(): Long = File(File(context.filesDir, "books"), "t")
        .listFiles()?.sumOf { it.length() } ?: 0L

    suspend fun downloadLibrary(books: List<BookRow>, packsFor: (BookRow) -> List<Int>): Result<Unit> =
        withContext(Dispatchers.IO) {
            runCatching {
                _library.value = LibraryState(0, books.size, usedBytes(), running = true)
                var done = 0
                for (book in books) {
                    val packs = packsFor(book)
                    if (packs.isNotEmpty() && !isDownloaded(book, packs)) {
                        download(book, packs)
                    }
                    done += 1
                    _library.value = LibraryState(done, books.size, usedBytes(), running = true)
                }
                _library.value = LibraryState(done, books.size, usedBytes(), finished = true)
            }.onFailure {
                _library.value = _library.value.copy(running = false, failed = true)
            }.map { }
        }

    private fun contentsFile(shelf: Int): File = File(File(context.filesDir, "books/c"), "$shelf.bin")

    /**
     * The packs that ship inside the APK. The library's text is bundled at build time (see
     * scripts/bundle-books.mjs), so a book whose packs are all here opens with no connection at all;
     * anything outside the bundle still downloads exactly as it did before.
     */
    private val bundled: Set<Int> by lazy {
        runCatching {
            val body = context.assets.open("books/bundled.json").bufferedReader().use { it.readText() }
            val array = JSONObject(body).optJSONArray("packs") ?: return@runCatching emptySet<Int>()
            (0 until array.length()).map { array.optInt(it) }.toSet()
        }.getOrDefault(emptySet())
    }

    fun isBundled(pack: Int): Boolean = bundled.contains(pack)

    private fun hasAsset(path: String): Boolean =
        runCatching { context.assets.open(path).close(); true }.getOrDefault(false)

    private fun copyAsset(path: String, target: File) {
        target.parentFile?.mkdirs()
        context.assets.open(path).use { input ->
            java.io.FileOutputStream(target).use { output -> input.copyTo(output) }
        }
    }

    fun isDownloaded(book: BookRow, packs: List<Int>): Boolean =
        packs.isNotEmpty() && packs.all { packFile(it).exists() } && contentsFile(book.shelf).exists()

    /** Whether this book's text ships inside the APK, so it opens with no connection at all. */
    fun isBundledBook(packs: List<Int>): Boolean = packs.isNotEmpty() && packs.all { isBundled(it) }

    fun packFile(pack: Int): File = File(File(context.filesDir, "books/t"), "$pack.bin")

    /** The table of contents file for a shelf, downloaded if it is not there yet. */
    suspend fun contents(book: BookRow): File? = withContext(Dispatchers.IO) {
        val target = contentsFile(book.shelf)
        if (target.exists()) return@withContext target
        runCatching {
            val asset = "books/c/" + book.shelf + ".bin"
            if (hasAsset(asset)) copyAsset(asset, target)
            else fetch("https://kunuzalmihrab.com/data/books/c/${book.shelf}.bin", target)
            target
        }.onFailure {
            Log.w(TAG, "contents failed for shelf ${book.shelf}: ${it.javaClass.simpleName}: ${it.message}")
        }.getOrNull()
    }

    suspend fun download(book: BookRow, packs: List<Int>): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            update(book.slug) { it.copy(running = true, failed = false, packsTotal = packs.size) }
            var done = 0
            var bytes = 0L
            for (pack in packs) {
                val target = packFile(pack)
                if (!target.exists()) {
                    if (isBundled(pack)) copyAsset("books/t/$pack.bin", target)
                    else fetch("https://kunuzalmihrab.com/data/books/t/$pack.bin", target)
                }
                done += 1
                bytes += target.length()
                update(book.slug) {
                    it.copy(packsDone = done, bytes = bytes, packsTotal = packs.size, running = true)
                }
            }
            contents(book)
            update(book.slug) {
                it.copy(packsDone = packs.size, running = false, failed = false, bytes = bytes)
            }
        }.onFailure {
            // A failure that leaves no trace is a failure nobody can diagnose: the screen only says
            // the text could not be downloaded, so the reason is written here.
            Log.w(TAG, "download failed for ${book.slug}: ${it.javaClass.simpleName}: ${it.message}")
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
        val code = connection.responseCode
        // An error page written into a .bin would look like a downloaded book, so only a real body
        // is kept.
        if (code !in 200..299) {
            connection.disconnect()
            throw java.io.IOException("HTTP " + code + " for " + url)
        }
        val resuming = code == HttpURLConnection.HTTP_PARTIAL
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
