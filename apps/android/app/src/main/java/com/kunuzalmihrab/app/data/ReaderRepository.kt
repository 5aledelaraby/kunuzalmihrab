package com.kunuzalmihrab.app.data

import android.content.Context
import com.kunuzalmihrab.app.data.local.AyahDao
import com.kunuzalmihrab.app.data.local.AyahEntity
import com.kunuzalmihrab.app.data.local.ProgressDao
import com.kunuzalmihrab.app.data.local.ReadMarkEntity
import com.kunuzalmihrab.app.data.local.ReadingPositionEntity
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

/**
 * The reader's text. The Quran, its translation and tafsir al-Muyassar ship inside the app as two
 * assets, so reading works with no network at all. The assets are parsed once, on the first surah
 * that is opened, and kept for the life of the process.
 */
class ReaderRepository(
    private val context: Context,
    private val ayahs: AyahDao,
    private val progress: ProgressDao,
) {

    private val surahs: Map<Int, List<AyahEntity>> by lazy { loadAyahs() }
    private val tafsir: Map<String, String> by lazy { loadTafsir() }

    fun ayahs(surah: Int): List<AyahEntity> = surahs[surah].orEmpty()

    fun tafsir(surah: Int, ayah: Int): String? = tafsir["$surah:$ayah"]

    /** Remembers where the reader stopped and counts the ayah towards today's goal. */
    suspend fun markReading(surah: Int, ayah: Int, surahName: String) {
        progress.saveReading(
            ReadingPositionEntity(surah = surah, ayah = ayah, surahName = surahName),
        )
        val day = today()
        val current = ayahs.markFor(day, surah) ?: 0
        if (ayah > current) ayahs.saveMark(ReadMarkEntity(day = day, surah = surah, maxAyah = ayah))
    }

    private suspend fun loadAyahs(): Map<Int, List<AyahEntity>> = withContext(Dispatchers.IO) {
        val body = context.assets.open("quran/ayahs.json").bufferedReader().use { it.readText() }
        val array = JSONArray(body)
        val grouped = LinkedHashMap<Int, MutableList<AyahEntity>>()
        for (index in 0 until array.length()) {
            val row = array.getJSONObject(index)
            val surah = row.getInt("s")
            grouped.getOrPut(surah) { mutableListOf() }.add(
                AyahEntity(
                    surah = surah,
                    ayah = row.getInt("a"),
                    textUthmani = row.optString("t"),
                    translation = row.optString("tr").ifBlank { null },
                ),
            )
        }
        grouped
    }

    private suspend fun loadTafsir(): Map<String, String> = withContext(Dispatchers.IO) {
        val body = context.assets.open("quran/tafsir-muyassar.json").bufferedReader().use { it.readText() }
        val root = JSONObject(body)
        val map = HashMap<String, String>(root.length())
        root.keys().forEach { key -> map[key] = root.optString(key) }
        map
    }

    private fun today(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
}
