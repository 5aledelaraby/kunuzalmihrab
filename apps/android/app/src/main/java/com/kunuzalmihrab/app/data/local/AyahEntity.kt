package com.kunuzalmihrab.app.data.local

import androidx.room.Dao
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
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

/** Minutes listened on a given day, which is what a minutes goal counts. */
@Entity(tableName = "listen_marks", primaryKeys = ["day"])
data class ListenMarkEntity(
    val day: String,
    val minutes: Int,
)

@Dao
interface ReadMarkDao {

    @Query("SELECT * FROM read_marks WHERE day = :day")
    fun observeMarks(day: String): Flow<List<ReadMarkEntity>>

    @Query("SELECT maxAyah FROM read_marks WHERE day = :day AND surah = :surah")
    suspend fun markFor(day: String, surah: Int): Int?

    @Upsert
    suspend fun saveMark(mark: ReadMarkEntity)

    @Query("UPDATE read_marks SET maxAyah = :ayah WHERE day = :day AND surah = :surah AND maxAyah < :ayah")
    suspend fun raiseMark(day: String, surah: Int, ayah: Int): Int

    @Query("SELECT COUNT(*) FROM read_marks WHERE day = :day AND surah = :surah")
    suspend fun marksFor(day: String, surah: Int): Int

    @Insert
    suspend fun insertMark(mark: ReadMarkEntity)

    /**
     * One transaction, so two quick scrolls cannot both read the old value and write past each other.
     * Written as update-then-insert rather than an upsert statement: the SQL `ON CONFLICT ... DO
     * UPDATE` form needs SQLite 3.24 and this app installs down to API 24, where it does not exist.
     */
    @Transaction
    suspend fun bumpMark(day: String, surah: Int, ayah: Int) {
        if (raiseMark(day, surah, ayah) == 0 && marksFor(day, surah) == 0) {
            insertMark(ReadMarkEntity(day = day, surah = surah, maxAyah = ayah))
        }
    }

    @Query("UPDATE listen_marks SET minutes = minutes + 1 WHERE day = :day")
    suspend fun incrementMinutes(day: String): Int

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertMinutes(mark: ListenMarkEntity)

    /** The same reason as [bumpMark]: no upsert syntax, one transaction instead. */
    @Transaction
    suspend fun addListenedMinute(day: String) {
        if (incrementMinutes(day) == 0) insertMinutes(ListenMarkEntity(day = day, minutes = 1))
    }

    @Query("SELECT minutes FROM listen_marks WHERE day = :day")
    fun observeMinutes(day: String): Flow<Int?>
}
