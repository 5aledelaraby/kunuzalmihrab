package com.kunuzalmihrab.app.di

import android.content.Context
import androidx.room.Room
import com.kunuzalmihrab.app.data.local.MihrabDatabase
import com.kunuzalmihrab.app.data.prefs.SettingsRepository
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

/** The app-wide objects: one database, one settings store. */
@Module
@InstallIn(SingletonComponent::class)
object AppModule {

    @Provides
    @Singleton
    fun provideDatabase(@ApplicationContext context: Context): MihrabDatabase =
        Room.databaseBuilder(context, MihrabDatabase::class.java, "mihrab.db").build()

    @Provides
    @Singleton
    fun provideSettings(@ApplicationContext context: Context): SettingsRepository =
        SettingsRepository(context)
}
