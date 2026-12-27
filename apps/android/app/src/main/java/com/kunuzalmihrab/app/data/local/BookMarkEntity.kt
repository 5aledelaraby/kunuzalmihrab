package com.kunuzalmihrab.app.data.local

import androidx.room.Dao
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Upsert
import kotlinx.coroutines.flow.Flow

/** Where the reader stopped in one book: the page index in the book's own page stream. */
@Entity(tableName = "book_positions")
data class BookPositionEntity(
    @PrimaryKey val slug: String,
    val page: Int,
    val title: String,
    val updatedAt: Long = System.currentTimeMillis(),
)

/** A page the reader marked in a book. */
@Entity(tableName = "book_marks", primaryKeys = ["slug", "page"])
data class BookMarkEntity(
    val slug: String,
    val page: Int,
    val label: String,
    val createdAt: Long = System.currentTimeMillis(),
)

@Dao
interface BookMarkDao {

    @Query("SELECT * FROM book_positions ORDER BY updatedAt DESC")
    fun observePositions(): Flow<List<BookPositionEntity>>

    @Query("SELECT * FROM book_positions WHERE slug = :slug")
    suspend fun position(slug: String): BookPositionEntity?

    @Upsert
    suspend fun savePosition(position: BookPositionEntity)

    @Query("SELECT * FROM book_marks WHERE slug = :slug ORDER BY page")
    fun observeMarks(slug: String): Flow<List<BookMarkEntity>>

    @Query("SELECT * FROM book_marks ORDER BY createdAt DESC")
    fun observeAllMarks(): Flow<List<BookMarkEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun addMark(mark: BookMarkEntity)

    @Query("DELETE FROM book_marks WHERE slug = :slug AND page = :page")
    suspend fun removeMark(slug: String, page: Int)
}
