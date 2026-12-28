package com.kunuzalmihrab.app.data.local

import androidx.room.Dao
import androidx.room.Entity
import androidx.room.Query
import androidx.room.Upsert
import kotlinx.coroutines.flow.Flow

/**
 * One ayah the reader has memorised. The pair is the key: marking the same ayah twice is the same
 * fact, not a second row, so the count can never drift from what was actually marked.
 */
@Entity(tableName = "memorised", primaryKeys = ["surah", "ayah"])
data class MemorisedEntity(
    val surah: Int,
    val ayah: Int,
    val markedAt: Long = System.currentTimeMillis(),
)

/**
 * A recitation the reader recorded while testing himself. The audio itself stays a file in the app's
 * own storage; this row is what the review list reads.
 */
@Entity(tableName = "recitations")
data class RecitationEntity(
    @androidx.room.PrimaryKey(autoGenerate = true) val id: Long = 0,
    val surah: Int,
    val fromAyah: Int,
    val toAyah: Int,
    val path: String,
    val seconds: Int,
    val createdAt: Long = System.currentTimeMillis(),
)

@Dao
interface MemoryDao {

    @Query("SELECT * FROM memorised WHERE surah = :surah ORDER BY ayah")
    fun observeMemorised(surah: Int): Flow<List<MemorisedEntity>>

    @Query("SELECT surah, COUNT(*) AS count FROM memorised GROUP BY surah")
    fun observeCounts(): Flow<List<SurahCount>>

    @Upsert
    suspend fun mark(row: MemorisedEntity)

    @Query("DELETE FROM memorised WHERE surah = :surah AND ayah = :ayah")
    suspend fun unmark(surah: Int, ayah: Int)

    @Query("SELECT * FROM reviewed WHERE surah = :surah")
    fun observeReviewed(surah: Int): Flow<List<ReviewedEntity>>

    @Upsert
    suspend fun markReviewed(row: ReviewedEntity)

    @Query("DELETE FROM reviewed WHERE surah = :surah AND ayah = :ayah")
    suspend fun unmarkReviewed(surah: Int, ayah: Int)

    @Query("SELECT surah, COUNT(*) AS count FROM reviewed GROUP BY surah")
    fun observeReviewedCounts(): Flow<List<SurahCount>>

    @Query("SELECT * FROM recitations ORDER BY createdAt DESC")
    fun observeRecitations(): Flow<List<RecitationEntity>>

    @Upsert
    suspend fun saveRecitation(row: RecitationEntity): Long

    @Query("DELETE FROM recitations WHERE id = :id")
    suspend fun deleteRecitation(id: Long)
}

/**
 * One ayah the reader has reviewed by ear. Kept apart from what he has memorised: listening to a verse
 * is not the same claim as having it by heart.
 */
@Entity(tableName = "reviewed", primaryKeys = ["surah", "ayah"])
data class ReviewedEntity(
    val surah: Int,
    val ayah: Int,
    val reviewedAt: Long = System.currentTimeMillis(),
)

/** How many ayat of one surah are marked. */
data class SurahCount(val surah: Int, val count: Int)
