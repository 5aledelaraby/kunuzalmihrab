package com.kunuzalmihrab.app.di

import androidx.room.Room
import com.kunuzalmihrab.app.data.local.BookmarkDao
import com.kunuzalmihrab.app.data.local.MihrabDatabase
import com.kunuzalmihrab.app.data.prefs.SettingsRepository
import org.koin.android.ext.koin.androidContext
import org.koin.dsl.module

/** The app-wide objects: one database, one settings store. */
val appModule = module {
    single {
        Room.databaseBuilder(androidContext(), MihrabDatabase::class.java, "mihrab.db").build()
    }
    single<BookmarkDao> { get<MihrabDatabase>().bookmarks() }
    single { SettingsRepository(androidContext()) }
}
