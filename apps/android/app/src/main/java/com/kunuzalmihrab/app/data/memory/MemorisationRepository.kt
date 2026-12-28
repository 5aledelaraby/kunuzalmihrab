package com.kunuzalmihrab.app.data.memory

import android.content.Context
import com.kunuzalmihrab.app.data.AyahRow
import com.kunuzalmihrab.app.data.QuranStore
import com.kunuzalmihrab.app.data.local.MemoryDao
import com.kunuzalmihrab.app.data.local.MemorisedEntity
import com.kunuzalmihrab.app.data.local.RecitationEntity
import com.kunuzalmihrab.app.data.local.ReviewedEntity
import com.kunuzalmihrab.app.data.local.SurahCount
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.withContext

/**
 * Memorising and reciting. What is memorised is a fact the reader marks himself; what is recorded is
 * his own voice, kept on the phone. Nothing here judges a recitation: the app cannot hear, so it
 * records, plays back and lets him compare against the reciter's own audio.
 */
class MemorisationRepository(
    private val context: Context,
    private val store: QuranStore,
    private val dao: MemoryDao,
) {

    suspend fun ayahs(surah: Int): List<AyahRow> =
        withContext(Dispatchers.IO) { runCatching { store.ayahs(surah) }.getOrDefault(emptyList()) }

    fun memorised(surah: Int): Flow<List<MemorisedEntity>> = dao.observeMemorised(surah)

    fun counts(): Flow<List<SurahCount>> = dao.observeCounts()

    fun recitations(): Flow<List<RecitationEntity>> = dao.observeRecitations()

    /** مراجعة الصوت: what has been reviewed by ear, kept apart from what is memorised. */
    fun reviewed(surah: Int): Flow<List<ReviewedEntity>> = dao.observeReviewed(surah)

    fun reviewedCounts(): Flow<List<SurahCount>> = dao.observeReviewedCounts()

    suspend fun markReviewed(surah: Int, ayah: Int) = withContext(Dispatchers.IO) {
        dao.markReviewed(ReviewedEntity(surah = surah, ayah = ayah))
    }

    suspend fun unmarkReviewed(surah: Int, ayah: Int) = withContext(Dispatchers.IO) {
        dao.unmarkReviewed(surah, ayah)
    }

    suspend fun mark(surah: Int, ayah: Int) = withContext(Dispatchers.IO) {
        dao.mark(MemorisedEntity(surah = surah, ayah = ayah))
    }

    suspend fun unmark(surah: Int, ayah: Int) = withContext(Dispatchers.IO) { dao.unmark(surah, ayah) }

    /** Where a recording goes: the app's own storage, one file per take, never in the cache. */
    fun recordingFile(): File {
        val dir = File(context.filesDir, "recitations").apply { mkdirs() }
        return File(dir, "take-${System.currentTimeMillis()}.m4a")
    }

    suspend fun saveRecitation(
        surah: Int,
        fromAyah: Int,
        toAyah: Int,
        file: File,
        seconds: Int,
    ): Long = withContext(Dispatchers.IO) {
        dao.saveRecitation(
            RecitationEntity(
                surah = surah,
                fromAyah = fromAyah,
                toAyah = toAyah,
                path = file.absolutePath,
                seconds = seconds,
            ),
        )
    }

    suspend fun deleteRecitation(id: Long, path: String) = withContext(Dispatchers.IO) {
        runCatching { File(path).delete() }
        dao.deleteRecitation(id)
    }
}
