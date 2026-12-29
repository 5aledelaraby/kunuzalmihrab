package com.kunuzalmihrab.app.data

import com.kunuzalmihrab.app.data.local.ReadMarkDao
import com.kunuzalmihrab.app.data.local.ProgressDao
import com.kunuzalmihrab.app.data.local.ReadingPositionEntity
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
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


    /** The reader's saved place, for the khatma screen's count. */
    fun observeReading(): Flow<ReadingPositionEntity?> = progress.observeReading()

    suspend fun surahs(): List<SurahRow> =
        withContext(Dispatchers.IO) { runCatching { store.surahs() }.getOrDefault(emptyList()) }

    /** The Quran, searched by its own text. Folding and matching live in [ArabicSearch]. */
    suspend fun searchAyahs(query: String, limit: Int = 40): List<AyahRow> =
        withContext(Dispatchers.IO) { runCatching { store.searchAyahs(query, limit) }.getOrDefault(emptyList()) }

    suspend fun searchTranslations(query: String, limit: Int = 40): List<AyahRow> =
        withContext(Dispatchers.IO) { runCatching { store.searchTranslations(query, limit) }.getOrDefault(emptyList()) }

    suspend fun tafsir(surah: Int, ayah: Int): String? =
        withContext(Dispatchers.IO) { runCatching { store.tafsir(surah, ayah) }.getOrNull() }

    /** Remembers where the reader stopped and counts the ayah towards today's goal. */
    suspend fun markReading(surah: Int, ayah: Int, surahName: String) {
        progress.saveReading(
            ReadingPositionEntity(surah = surah, ayah = ayah, surahName = surahName),
        )
        marks.bumpMark(day = today(), surah = surah, ayah = ayah)
    }

    private fun today(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
}
