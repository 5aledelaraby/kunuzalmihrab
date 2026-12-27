package com.kunuzalmihrab.app.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

/**
 * The app's own store. Phase 2 carries the bookmark table to prove the pipeline end to end; the
 * reading position, goals, khatma and the bundled content tables join it in phases 4 and 6.
 */
@Database(entities = [BookmarkEntity::class], version = 1, exportSchema = true)
abstract class MihrabDatabase : RoomDatabase() {

    abstract fun bookmarks(): BookmarkDao

    companion object {
        @Volatile
        private var instance: MihrabDatabase? = null

        fun get(context: Context): MihrabDatabase =
            instance ?: synchronized(this) {
                instance ?: Room.databaseBuilder(context, MihrabDatabase::class.java, "mihrab.db")
                    .build()
                    .also { instance = it }
            }
    }
}
