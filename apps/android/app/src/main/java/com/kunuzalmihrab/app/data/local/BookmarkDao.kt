package com.kunuzalmihrab.app.data.local

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface BookmarkDao {

    @Query("SELECT * FROM bookmarks ORDER BY createdAt DESC")
    fun observeAll(): Flow<List<BookmarkEntity>>

    @Query("SELECT * FROM bookmarks WHERE surah = :surah ORDER BY ayah")
    fun observeInSurah(surah: Int): Flow<List<BookmarkEntity>>

    @Query("DELETE FROM bookmarks WHERE surah = :surah AND ayah = :ayah")
    suspend fun deleteAt(surah: Int, ayah: Int)

    @Query("SELECT COUNT(*) FROM bookmarks WHERE surah = :surah")
    fun countInSurah(surah: Int): Flow<Int>

    @Insert
    suspend fun insert(bookmark: BookmarkEntity): Long

    @Delete
    suspend fun delete(bookmark: BookmarkEntity)
}
