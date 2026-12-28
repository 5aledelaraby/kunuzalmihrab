package com.kunuzalmihrab.app.data.content

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** One row of فهرس السور, exactly as the owner's page prints it. */
data class FahrasEntry(
    val number: Int,
    val name: String,
    val place: String,
    val ayahs: Int,
    val order: Int,
    val juz: Int,
    val pages: String,
)

/** One juz and where it starts. The surah number is resolved from the index, never guessed. */
data class JuzEntry(
    val number: Int,
    val surah: String,
    val ayah: Int,
    val surahNumber: Int,
)

/**
 * فهرس السور and الأجزاء: the owner's own index pages, carried into the app as data. Both are read
 * from the assets, so the two screens open with no connection and no download.
 */
class QuranIndexRepository(private val context: Context) {

    private var fahrasCache: List<FahrasEntry>? = null
    private var juzCache: List<JuzEntry>? = null

    suspend fun fahras(): List<FahrasEntry> = withContext(Dispatchers.IO) {
        fahrasCache ?: runCatching {
            val rows = JSONObject(read("content/fahras.json")).getJSONArray("surahs")
            (0 until rows.length()).map { index ->
                val row = rows.getJSONObject(index)
                FahrasEntry(
                    number = row.getInt("number"),
                    name = row.getString("name"),
                    place = row.optString("place", "makkah"),
                    ayahs = row.optInt("ayahs"),
                    order = row.optInt("order"),
                    juz = row.optInt("juz"),
                    pages = row.optString("pages"),
                )
            }
        }.getOrDefault(emptyList()).also { fahrasCache = it }
    }

    suspend fun juz(): List<JuzEntry> = withContext(Dispatchers.IO) {
        juzCache ?: runCatching {
            val index = fahras().associate { it.name to it.number }
            val rows = JSONObject(read("content/juz.json")).getJSONArray("juz")
            (0 until rows.length()).map { position ->
                val row = rows.getJSONObject(position)
                val surah = row.getString("surah")
                JuzEntry(
                    number = row.getInt("number"),
                    surah = surah,
                    ayah = row.getInt("ayah"),
                    surahNumber = index[surah] ?: 0,
                )
            }
        }.getOrDefault(emptyList()).also { juzCache = it }
    }

    private fun read(path: String): String =
        context.assets.open(path).bufferedReader().use { it.readText() }
}
