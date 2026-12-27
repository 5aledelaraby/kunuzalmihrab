package com.kunuzalmihrab.app.data.audio

import android.content.Context
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withContext

/** How far a surah's download has got, per reciter and surah. */
data class DownloadState(
    val reciterId: Int,
    val surah: Int,
    val bytes: Long = 0,
    val total: Long = -1,
    val running: Boolean = false,
    val failed: Boolean = false,
) {
    val fraction: Float get() = if (total > 0) (bytes.toFloat() / total).coerceIn(0f, 1f) else 0f
}

/**
 * Downloads one surah at a time from the reciter's own server into the app's files, resuming a
 * partial file with a Range request rather than starting again. The player reads the local file when
 * it exists, so a downloaded surah plays with no network at all.
 */
class AudioDownloads(private val context: Context) {

    private val _state = MutableStateFlow<DownloadState?>(null)
    val state: StateFlow<DownloadState?> = _state

    fun file(reciterId: Int, surah: Int): File =
        File(File(context.filesDir, "audio/$reciterId"), String.format(java.util.Locale.US, "%03d.mp3", surah))

    fun isDownloaded(reciterId: Int, surah: Int): Boolean = file(reciterId, surah).exists()

    suspend fun download(reciter: Reciter, surah: Int): Result<File> = withContext(Dispatchers.IO) {
        runCatching {
            val target = file(reciter.id, surah)
            target.parentFile?.mkdirs()
            val already = if (target.exists()) target.length() else 0L
            _state.value = DownloadState(reciter.id, surah, already, -1, running = true)

            val connection = (URL(reciter.urlFor(surah)).openConnection() as HttpURLConnection).apply {
                connectTimeout = 15_000
                readTimeout = 30_000
                if (already > 0) setRequestProperty("Range", "bytes=$already-")
            }
            connection.connect()
            val resuming = connection.responseCode == HttpURLConnection.HTTP_PARTIAL
            val total = connection.contentLengthLong.let { if (it > 0) it + if (resuming) already else 0 else -1 }
            connection.inputStream.use { input ->
                java.io.FileOutputStream(target, resuming).use { output ->
                    val buffer = ByteArray(64 * 1024)
                    var written = if (resuming) already else 0L
                    var read = input.read(buffer)
                    while (read >= 0) {
                        output.write(buffer, 0, read)
                        written += read
                        _state.value = DownloadState(reciter.id, surah, written, total, running = true)
                        read = input.read(buffer)
                    }
                }
            }
            connection.disconnect()
            _state.value = DownloadState(reciter.id, surah, target.length(), target.length(), running = false)
            target
        }.onFailure {
            _state.value = DownloadState(reciter.id, surah, 0, -1, running = false, failed = true)
        }
    }
}
