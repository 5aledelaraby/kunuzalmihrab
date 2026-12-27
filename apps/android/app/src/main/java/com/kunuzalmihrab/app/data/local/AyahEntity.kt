package com.kunuzalmihrab.app.data.local

import androidx.room.Dao
import androidx.room.Entity
import androidx.room.Query
import androidx.room.Upsert
import kotlinx.coroutines.flow.Flow

/**
 * The highest ayah reached in a surah on a given day, which is what the daily goal counts. The text
 * itself is not here: it lives in the bundled Quran database, read-only, and never changes.
 */
@Entity(tableName = "read_marks", primaryKeys = ["day", "surah"])
data class ReadMarkEntity(
    val day: String,
    val surah: Int,
    val maxAyah: Int,
)

@Dao
interface ReadMarkDao {

    @Query("SELECT * FROM read_marks WHERE day = :day")
    fun observeMarks(day: String): Flow<List<ReadMarkEntity>>

    @Query("SELECT maxAyah FROM read_marks WHERE day = :day AND surah = :surah")
    suspend fun markFor(day: String, surah: Int): Int?

    @Upsert
    suspend fun saveMark(mark: ReadMarkEntity)
}
