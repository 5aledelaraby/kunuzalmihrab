package com.kunuzalmihrab.app.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey

/**
 * Where the reader stopped. One row only (id = 1): the app resumes the last place, the way the
 * website does, instead of keeping a history nobody reads.
 */
@Entity(tableName = "reading_position")
data class ReadingPositionEntity(
    @PrimaryKey val id: Int = 1,
    val surah: Int,
    val ayah: Int,
    val surahName: String,
    val updatedAt: Long = System.currentTimeMillis(),
)

/** Where the listener stopped, kept apart from reading so neither overwrites the other. */
@Entity(tableName = "listen_position")
data class ListenPositionEntity(
    @PrimaryKey val id: Int = 1,
    val surah: Int,
    val surahName: String,
    val reciter: String,
    val positionMs: Long,
    val updatedAt: Long = System.currentTimeMillis(),
)

/**
 * The daily goal the reader chose. Kind is "verses" or "minutes"; the progress against it is counted
 * from reading and listening once those exist, so nothing here is invented.
 */
@Entity(tableName = "daily_goal")
data class DailyGoalEntity(
    @PrimaryKey val id: Int = 1,
    val kind: String = "verses",
    val target: Int = 10,
    val updatedAt: Long = System.currentTimeMillis(),
)

/** The surah list, synced once from the site's public API and then read offline. */
@Entity(tableName = "surahs")
data class SurahEntity(
    @PrimaryKey val number: Int,
    val nameArabic: String,
    val nameSimple: String,
    val revelationPlace: String,
    val versesCount: Int,
    val pageStart: Int,
    val pageEnd: Int,
)
