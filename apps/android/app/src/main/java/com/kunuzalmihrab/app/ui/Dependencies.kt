package com.kunuzalmihrab.app.ui

import com.kunuzalmihrab.app.data.DashboardRepository
import com.kunuzalmihrab.app.data.audio.AudioDownloads
import com.kunuzalmihrab.app.data.audio.AyahTiming
import com.kunuzalmihrab.app.data.books.BookCatalogue
import com.kunuzalmihrab.app.data.books.BookDownloads
import com.kunuzalmihrab.app.data.books.BookReader
import com.kunuzalmihrab.app.data.audio.ReciterCatalogue
import com.kunuzalmihrab.app.data.QuranRepository
import com.kunuzalmihrab.app.data.ReaderRepository
import com.kunuzalmihrab.app.data.local.BookMarkDao
import com.kunuzalmihrab.app.data.local.MemoryDao
import com.kunuzalmihrab.app.data.memory.MemorisationRepository
import com.kunuzalmihrab.app.data.memory.QuizRepository
import com.kunuzalmihrab.app.data.content.AdhkarRepository
import com.kunuzalmihrab.app.data.content.AttributionRepository
import com.kunuzalmihrab.app.data.content.DuasRepository
import com.kunuzalmihrab.app.data.content.StoriesRepository
import com.kunuzalmihrab.app.data.content.GuidesRepository
import com.kunuzalmihrab.app.data.content.EncyclopediaRepository
import com.kunuzalmihrab.app.data.content.HadithRepository
import com.kunuzalmihrab.app.data.content.PagesRepository
import com.kunuzalmihrab.app.data.content.TajweedText
import com.kunuzalmihrab.app.data.content.TopicsRepository
import com.kunuzalmihrab.app.data.content.QuranIndexRepository
import com.kunuzalmihrab.app.data.content.ReciterDirectory
import com.kunuzalmihrab.app.data.content.NamesRepository
import com.kunuzalmihrab.app.data.content.TajweedRepository
import com.kunuzalmihrab.app.data.local.BookmarkDao
import com.kunuzalmihrab.app.data.prefs.SettingsRepository
import org.koin.core.component.KoinComponent
import org.koin.core.component.inject

/**
 * The one place screens reach the graph. Koin's Compose binding is not on this version's classpath, so
 * screens ask this object rather than each declaring its own holder, which is what they used to do.
 */
object AppGraph : KoinComponent {
    val dashboard: DashboardRepository by inject()
    val quran: QuranRepository by inject()
    val reader: ReaderRepository by inject()
    val bookmarks: BookmarkDao by inject()
    val bookMarks: BookMarkDao by inject()
    val settings: SettingsRepository by inject()
    val reciters: ReciterCatalogue by inject()
    val downloads: AudioDownloads by inject()
    val timing: AyahTiming by inject()
    val books: BookCatalogue by inject()
    val bookDownloads: BookDownloads by inject()
    val bookReader: BookReader by inject()
    val memory: MemoryDao by inject()
    val memorisation: MemorisationRepository by inject()
    val quiz: QuizRepository by inject()
    val tajweed: TajweedRepository by inject()
    val names: NamesRepository by inject()
    val adhkar: AdhkarRepository by inject()
    val index: QuranIndexRepository by inject()
    val directory: ReciterDirectory by inject()
    val attribution: AttributionRepository by inject()
    val duas: DuasRepository by inject()
    val stories: StoriesRepository by inject()
    val topics: TopicsRepository by inject()
    val tajweedText: TajweedText by inject()
    val guides: GuidesRepository by inject()
    val pages: PagesRepository by inject()
    val hadith: HadithRepository by inject()
    val encyclopedia: EncyclopediaRepository by inject()
}
