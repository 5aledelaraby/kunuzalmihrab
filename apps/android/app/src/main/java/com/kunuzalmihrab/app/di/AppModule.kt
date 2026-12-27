package com.kunuzalmihrab.app.di

import androidx.room.Room
import com.kunuzalmihrab.app.data.DashboardRepository
import com.kunuzalmihrab.app.data.QuranRepository
import com.kunuzalmihrab.app.data.ReaderRepository
import com.kunuzalmihrab.app.data.local.AyahDao
import com.kunuzalmihrab.app.data.local.BookmarkDao
import com.kunuzalmihrab.app.data.local.MihrabDatabase
import com.kunuzalmihrab.app.data.local.ProgressDao
import com.kunuzalmihrab.app.data.local.SurahDao
import com.kunuzalmihrab.app.data.prefs.SettingsRepository
import org.koin.android.ext.koin.androidContext
import org.koin.dsl.module

/** The app-wide objects: one database, its daos, the settings store and the two repositories. */
val appModule = module {
    single {
        Room.databaseBuilder(androidContext(), MihrabDatabase::class.java, "mihrab.db")
            // The app is a test build until phase 9; a schema change drops the local rows rather
            // than carrying migrations nobody has data worth keeping in yet.
            .fallbackToDestructiveMigration(dropAllTables = true)
            .build()
    }
    single<BookmarkDao> { get<MihrabDatabase>().bookmarks() }
    single<ProgressDao> { get<MihrabDatabase>().progress() }
    single<SurahDao> { get<MihrabDatabase>().surahs() }
    single<AyahDao> { get<MihrabDatabase>().ayahs() }
    single { SettingsRepository(androidContext()) }
    single { DashboardRepository(progress = get(), bookmarks = get(), ayahs = get()) }
    single { QuranRepository(dao = get()) }
    single { ReaderRepository(context = androidContext(), ayahs = get(), progress = get()) }
}
