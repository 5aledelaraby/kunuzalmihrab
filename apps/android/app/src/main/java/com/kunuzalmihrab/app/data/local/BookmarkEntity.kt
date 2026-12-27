package com.kunuzalmihrab.app.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey

/**
 * A bookmark the reader placed on a verse. The website keeps the same thing on the device
 * (apps/website/src/lib/storage.ts, Bookmark); the app keeps it in Room so it can be queried,
 * counted and later synced. Fields match the web model so an import is possible.
 */
@Entity(tableName = "bookmarks")
data class BookmarkEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val surah: Int,
    val ayah: Int,
    val note: String? = null,
    val collection: String? = null,
    val createdAt: Long = System.currentTimeMillis(),
)
