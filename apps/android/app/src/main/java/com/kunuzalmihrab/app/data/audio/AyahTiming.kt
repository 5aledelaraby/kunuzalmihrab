package com.kunuzalmihrab.app.data.audio

import android.content.Context
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray

/** Where one verse sits inside a surah's single audio file, in milliseconds. */
data class AyahWindow(val ayah: Int, val startMs: Long, val endMs: Long)

/**
 * Per-verse timings for one recitation, from MP3Quran's own ayat_timing endpoint. A surah is a single
 * audio file, so repeating a verse means seeking inside it, which needs to know where the verse
 * begins and ends.
 *
 * The reply is cached in the app's files: it never changes for a given surah and reciter, and a
 * repeat that had to reach the network every time would fail exactly when someone is listening
 * without a connection.
 */
class AyahTiming(private val context: Context) {

    private val memory = mutableMapOf<String, List<AyahWindow>>()

    private fun cacheFile(reciterId: Int, surah: Int): File =
        File(File(context.filesDir, "timing/$reciterId"), String.format(Locale.US, "%03d.json", surah))

    /** Null means the timings could not be had, so the screen says so rather than looping blindly. */
    suspend fun windows(reciterId: Int, surah: Int): List<AyahWindow>? = withContext(Dispatchers.IO) {
        val key = "$reciterId/$surah"
        memory[key] ?: runCatching {
            val file = cacheFile(reciterId, surah)
            val cached = if (file.exists() && file.length() > 0L) runCatching { parse(file.readText()) }.getOrNull() else null
            if (cached != null && cached.isNotEmpty()) {
                cached
            } else {
                // A cache file that will not parse is deleted rather than kept: keeping it would make
                // every later attempt read the same bad bytes and fail forever.
                if (file.exists()) file.delete()
                val url = "https://www.mp3quran.net/api/v3/ayat_timing?surah=$surah&read=$reciterId"
                val connection = (URL(url).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 15_000
                    readTimeout = 20_000
                }
                val text = connection.inputStream.bufferedReader().use { it.readText() }
                connection.disconnect()
                val fresh = parse(text)
                // Only a body that parsed and yielded verses is written to the cache, so an error page
                // or a half-received reply can never become the stored answer.
                if (fresh.isNotEmpty()) {
                    file.parentFile?.mkdirs()
                    file.writeText(text)
                }
                fresh
            }
        }.getOrNull()?.takeIf { it.isNotEmpty() }?.also { memory[key] = it }
    }

    private fun parse(body: String): List<AyahWindow> {
        val array = JSONArray(body)
        return (0 until array.length()).mapNotNull { index ->
            val row = array.optJSONObject(index) ?: return@mapNotNull null
            // Row zero is the opening, the isti'adha and basmala, which is not a verse.
            val ayah = row.optInt("ayah", 0)
            if (ayah <= 0) return@mapNotNull null
            val start = row.optLong("start_time", 0L)
            val end = row.optLong("end_time", 0L)
            if (end > start) AyahWindow(ayah, start, end) else null
        }.sortedBy { it.ayah }
    }
}
