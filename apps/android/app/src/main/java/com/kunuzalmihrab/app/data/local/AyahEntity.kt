package com.kunuzalmihrab.app.data.local

import androidx.room.Entity
import androidx.room.Dao
import androidx.room.Query
import androidx.room.Upsert
import kotlinx.coroutines.flow.Flow

/**
 * One ayah as it was read: the Uthmani text and its translation, kept together with the moment they
 * were fetched. The Quran Foundation terms allow this content to be cached for at most a week, so
 * fetchedAt is not decoration: the reader refreshes anything older before it shows it.
 */
@Entity(tableName = "ayahs", primaryKeys = ["surah", "ayah"])
data class AyahEntity(
    val surah: Int,
    val ayah: Int,
    val textUthmani: String,
    val translation: String?,
    val fetchedAt: Long = System.currentTimeMillis(),
)

/** The highest ayah reached in a surah on a given day, which is what the daily goal counts. */
@Entity(tableName = "read_marks", primaryKeys = ["day", "surah"])
data class ReadMarkEntity(
    val day: String,
    val surah: Int,
    val maxAyah: Int,
)

@Dao
interface AyahDao {

    @Query("SELECT * FROM ayahs WHERE surah = :surah ORDER BY ayah")
    fun observeSurah(surah: Int): Flow<List<AyahEntity>>

    @Query("SELECT COUNT(*) FROM ayahs WHERE surah = :surah AND fetchedAt >= :freshAfter")
    suspend fun freshCount(surah: Int, freshAfter: Long): Int

    @Upsert
    suspend fun upsertAll(ayahs: List<AyahEntity>)

    @Query("DELETE FROM ayahs WHERE surah = :surah")
    suspend fun clearSurah(surah: Int)

    @Query("SELECT MAX(fetchedAt) FROM ayahs WHERE surah = :surah")
    suspend fun newestFetch(surah: Int): Long?

    @Query("SELECT * FROM read_marks WHERE day = :day")
    fun observeMarks(day: String): Flow<List<ReadMarkEntity>>

    @Query("SELECT maxAyah FROM read_marks WHERE day = :day AND surah = :surah")
    suspend fun markFor(day: String, surah: Int): Int?

    @Upsert
    suspend fun saveMark(mark: ReadMarkEntity)
}
