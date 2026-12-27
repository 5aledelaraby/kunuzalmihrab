package com.kunuzalmihrab.app.data.local

import androidx.room.Dao
import androidx.room.Query
import androidx.room.Upsert
import kotlinx.coroutines.flow.Flow

@Dao
interface ProgressDao {

    @Query("SELECT * FROM reading_position WHERE id = 1")
    fun observeReading(): Flow<ReadingPositionEntity?>

    @Upsert
    suspend fun saveReading(position: ReadingPositionEntity)

    @Query("SELECT * FROM listen_position WHERE id = 1")
    fun observeListening(): Flow<ListenPositionEntity?>

    @Upsert
    suspend fun saveListening(position: ListenPositionEntity)

    @Query("SELECT * FROM daily_goal WHERE id = 1")
    fun observeGoal(): Flow<DailyGoalEntity?>

    @Upsert
    suspend fun saveGoal(goal: DailyGoalEntity)
}

@Dao
interface SurahDao {

    @Query("SELECT * FROM surahs ORDER BY number")
    fun observeAll(): Flow<List<SurahEntity>>

    @Query("SELECT * FROM surahs WHERE number = :number")
    fun observeOne(number: Int): Flow<SurahEntity?>

    @Query("SELECT COUNT(*) FROM surahs")
    suspend fun count(): Int

    @Upsert
    suspend fun upsertAll(surahs: List<SurahEntity>)
}
