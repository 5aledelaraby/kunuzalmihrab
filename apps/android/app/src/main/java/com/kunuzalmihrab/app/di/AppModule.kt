package com.kunuzalmihrab.app.di

import androidx.room.Room
import com.kunuzalmihrab.app.data.DashboardRepository
import com.kunuzalmihrab.app.data.QuranRepository
import com.kunuzalmihrab.app.data.QuranStore
import com.kunuzalmihrab.app.data.audio.AudioDownloads
import com.kunuzalmihrab.app.data.audio.AyahTiming
import com.kunuzalmihrab.app.data.books.BookCatalogue
import com.kunuzalmihrab.app.data.books.BookDownloads
import com.kunuzalmihrab.app.data.books.BookReader
import com.kunuzalmihrab.app.data.audio.ReciterCatalogue
import com.kunuzalmihrab.app.data.ReaderRepository
import com.kunuzalmihrab.app.data.local.ReadMarkDao
import com.kunuzalmihrab.app.data.local.BookMarkDao
import com.kunuzalmihrab.app.data.local.BookmarkDao
import com.kunuzalmihrab.app.data.local.MemoryDao
import com.kunuzalmihrab.app.data.memory.MemorisationRepository
import com.kunuzalmihrab.app.data.memory.QuizRepository
import com.kunuzalmihrab.app.data.content.AdhkarRepository
import com.kunuzalmihrab.app.data.content.AttributionRepository
import com.kunuzalmihrab.app.data.content.DuasRepository
import com.kunuzalmihrab.app.data.content.StoriesRepository
import com.kunuzalmihrab.app.data.content.TajweedText
import com.kunuzalmihrab.app.data.content.GuidesRepository
import com.kunuzalmihrab.app.data.content.EncyclopediaRepository
import com.kunuzalmihrab.app.data.content.HadithRepository
import com.kunuzalmihrab.app.data.content.PagesRepository
import com.kunuzalmihrab.app.data.content.TopicsRepository
import com.kunuzalmihrab.app.data.content.QuranIndexRepository
import com.kunuzalmihrab.app.data.content.ReciterDirectory
import com.kunuzalmihrab.app.data.content.NamesRepository
import com.kunuzalmihrab.app.data.content.TajweedRepository
import com.kunuzalmihrab.app.data.local.MihrabDatabase
import com.kunuzalmihrab.app.data.local.ProgressDao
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
    single<BookMarkDao> { get<MihrabDatabase>().bookMarks() }
    single<ProgressDao> { get<MihrabDatabase>().progress() }
    single<ReadMarkDao> { get<MihrabDatabase>().marks() }
    single<MemoryDao> { get<MihrabDatabase>().memory() }
    single { SettingsRepository(androidContext()) }
    single { DashboardRepository(progress = get(), bookmarks = get(), marks = get()) }
    single { QuranStore(androidContext()) }
    single { QuranRepository(store = get()) }
    single { ReaderRepository(store = get(), marks = get(), progress = get()) }
    single { ReciterCatalogue(androidContext()) }
    single { AudioDownloads(androidContext()) }
    single { AyahTiming(androidContext()) }
    single { BookCatalogue(androidContext()) }
    single { BookDownloads(androidContext()) }
    single { BookReader() }
    single { MemorisationRepository(androidContext(), get(), get()) }
    single { QuizRepository(get()) }
    single { TajweedRepository(androidContext()) }
    single { NamesRepository(androidContext()) }
    single { AdhkarRepository(androidContext()) }
    single { QuranIndexRepository(androidContext()) }
    single { ReciterDirectory(androidContext()) }
    single { AttributionRepository(androidContext()) }
    single { DuasRepository(androidContext()) }
    single { StoriesRepository(androidContext()) }
    single { TopicsRepository(androidContext()) }
    single { TajweedText(androidContext()) }
    single { GuidesRepository(androidContext()) }
    single { PagesRepository(androidContext()) }
    single { HadithRepository(androidContext()) }
    single { EncyclopediaRepository(androidContext()) }
}
