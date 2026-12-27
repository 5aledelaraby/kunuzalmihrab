package com.kunuzalmihrab.app.data

import com.kunuzalmihrab.app.data.local.ReadMarkDao
import com.kunuzalmihrab.app.data.local.ProgressDao
import com.kunuzalmihrab.app.data.local.ReadMarkEntity
import com.kunuzalmihrab.app.data.local.ReadingPositionEntity
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * The reader's data. The text, its translation and the tafsir come from the bundled database; the
 * reading position and the day's marks are the only things written, and they go to Room.
 */
class ReaderRepository(
    private val store: QuranStore,
    private val marks: ReadMarkDao,
    private val progress: ProgressDao,
) {

    suspend fun ayahs(surah: Int): List<AyahRow> =
        withContext(Dispatchers.IO) { runCatching { store.ayahs(surah) }.getOrDefault(emptyList()) }

    suspend fun tafsir(surah: Int, ayah: Int): String? =
        withContext(Dispatchers.IO) { runCatching { store.tafsir(surah, ayah) }.getOrNull() }

    /** Remembers where the reader stopped and counts the ayah towards today's goal. */
    suspend fun markReading(surah: Int, ayah: Int, surahName: String) {
        progress.saveReading(
            ReadingPositionEntity(surah = surah, ayah = ayah, surahName = surahName),
        )
        val day = today()
        val current = marks.markFor(day, surah) ?: 0
        if (ayah > current) marks.saveMark(ReadMarkEntity(day = day, surah = surah, maxAyah = ayah))
    }

    private fun today(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
}
