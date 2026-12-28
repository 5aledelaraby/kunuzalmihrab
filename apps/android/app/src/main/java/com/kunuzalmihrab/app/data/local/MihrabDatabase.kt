package com.kunuzalmihrab.app.data.local

import androidx.room.Database
import androidx.room.RoomDatabase

/**
 * The app's own store: what the reader does, never what the reader reads. The Quran text, its
 * translation and the tafsir live in the bundled read-only database; this one holds bookmarks, the
 * reading position, the listening position, the daily goal and the day's marks.
 */
@Database(
    entities = [
        BookmarkEntity::class,
        ReadingPositionEntity::class,
        ListenPositionEntity::class,
        DailyGoalEntity::class,
        ReadMarkEntity::class,
        ListenMarkEntity::class,
        BookPositionEntity::class,
        BookMarkEntity::class,
        MemorisedEntity::class,
        RecitationEntity::class,
        ReviewedEntity::class,
    ],
    version = 8,
    exportSchema = true,
)
abstract class MihrabDatabase : RoomDatabase() {

    abstract fun bookmarks(): BookmarkDao

    abstract fun progress(): ProgressDao

    abstract fun marks(): ReadMarkDao

    abstract fun bookMarks(): BookMarkDao

    abstract fun memory(): MemoryDao
}
