package com.kunuzalmihrab.app.data.local

import androidx.room.Database
import androidx.room.RoomDatabase

/**
 * The app's own store. Version 2 adds the reading position, the listening position, the daily goal
 * and the cached surah list. The bookmark table stays as it was.
 */
@Database(
    entities = [
        BookmarkEntity::class,
        ReadingPositionEntity::class,
        ListenPositionEntity::class,
        DailyGoalEntity::class,
        SurahEntity::class,
    ],
    version = 2,
    exportSchema = true,
)
abstract class MihrabDatabase : RoomDatabase() {

    abstract fun bookmarks(): BookmarkDao

    abstract fun progress(): ProgressDao

    abstract fun surahs(): SurahDao
}
