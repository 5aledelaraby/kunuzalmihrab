package com.kunuzalmihrab.app.data

import com.kunuzalmihrab.app.data.local.AyahDao
import com.kunuzalmihrab.app.data.local.AyahEntity
import com.kunuzalmihrab.app.data.local.ProgressDao
import com.kunuzalmihrab.app.data.local.ReadingPositionEntity
import com.kunuzalmihrab.app.data.local.ReadMarkEntity
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.withContext
import org.json.JSONObject

/**
 * The reader's data. A surah's text and translation are fetched from the site's own API and cached;
 * the Quran Foundation terms allow a cache of at most seven days, so anything older is fetched again
 * before it is shown. Nothing is bundled into the app.
 */
class ReaderRepository(
    private val ayahs: AyahDao,
    private val progress: ProgressDao,
) {

    fun ayahs(surah: Int): Flow<List<AyahEntity>> = ayahs.observeSurah(surah)

    /** Fetches the surah when the cache is missing or older than the allowed window. */
    suspend fun refreshIfStale(surah: Int, surahName: String): Result<Int> = withContext(Dispatchers.IO) {
        runCatching {
            val newest = ayahs.newestFetch(surah)
            val fresh = newest != null && newest >= System.currentTimeMillis() - CACHE_WINDOW_MS
            if (fresh) return@runCatching ayahs.freshCount(surah, 0)
            val body = URL("$ENDPOINT/surahs/$surah?editions=uthmani,en-saheeh").openConnection().let { c ->
                c.connectTimeout = 15_000
                c.readTimeout = 25_000
                (c as HttpURLConnection).requestMethod = "GET"
                c.getInputStream().bufferedReader().use { it.readText() }
            }
            val root = JSONObject(body)
            val list = root.getJSONObject("data").getJSONArray("ayahs")
            val now = System.currentTimeMillis()
            val rows = (0 until list.length()).map { index ->
                val ayah = list.getJSONObject(index)
                AyahEntity(
                    surah = surah,
                    ayah = ayah.getInt("ayah"),
                    textUthmani = ayah.optJSONObject("texts")?.optString("uthmani").orEmpty(),
                    translation = ayah.optJSONObject("texts")?.optString("en-saheeh")?.ifBlank { null },
                    fetchedAt = now,
                )
            }.filter { it.textUthmani.isNotBlank() }
            ayahs.clearSurah(surah)
            ayahs.upsertAll(rows)
            rows.size
        }
    }

    /** Remembers where the reader stopped and counts the ayah towards today's goal. */
    suspend fun markReading(surah: Int, ayah: Int, surahName: String) {
        progress.saveReading(
            ReadingPositionEntity(surah = surah, ayah = ayah, surahName = surahName),
        )
        val day = today()
        val current = ayahs.markFor(day, surah) ?: 0
        if (ayah > current) ayahs.saveMark(ReadMarkEntity(day = day, surah = surah, maxAyah = ayah))
    }

    private fun today(): String =
        SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    private companion object {
        const val ENDPOINT = "https://kunuzalmihrab.com/v1/quran"
        const val CACHE_WINDOW_MS = 7L * 24 * 60 * 60 * 1000
    }
}
