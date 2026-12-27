package com.kunuzalmihrab.app.data.local

import androidx.room.Database
import androidx.room.RoomDatabase

/**
 * The app's own store. Version 2 added the reading position, the listening position, the daily goal
 * and the surah list; version 3 adds the ayah text cache and the day's reading marks.
 */
@Database(
    entities = [
        BookmarkEntity::class,
        ReadingPositionEntity::class,
        ListenPositionEntity::class,
        DailyGoalEntity::class,
        SurahEntity::class,
        AyahEntity::class,
        ReadMarkEntity::class,
    ],
    version = 3,
    exportSchema = true,
)
abstract class MihrabDatabase : RoomDatabase() {

    abstract fun bookmarks(): BookmarkDao

    abstract fun progress(): ProgressDao

    abstract fun surahs(): SurahDao

    abstract fun ayahs(): AyahDao
}
