package com.kunuzalmihrab.app.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LocalLibrary
import androidx.compose.material.icons.outlined.MenuBook
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.ui.NavDisplay
import androidx.savedstate.serialization.SavedStateConfiguration
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.ui.components.MihrabBackdrop
import com.kunuzalmihrab.app.ui.components.ScreenEnter
import com.kunuzalmihrab.app.ui.components.OfflineBar
import com.kunuzalmihrab.app.ui.components.rememberOnline
import com.kunuzalmihrab.app.ui.screens.HomeScreen
import com.kunuzalmihrab.app.ui.screens.BookReaderScreen
import com.kunuzalmihrab.app.ui.screens.LibraryScreen
import com.kunuzalmihrab.app.ui.screens.MemorisationScreen
import com.kunuzalmihrab.app.ui.screens.MoreScreen
import com.kunuzalmihrab.app.ui.screens.SectionsScreen
import com.kunuzalmihrab.app.ui.screens.QuranScreen
import com.kunuzalmihrab.app.ui.screens.AdhkarScreen
import com.kunuzalmihrab.app.ui.screens.FahrasScreen
import com.kunuzalmihrab.app.ui.screens.JuzScreen
import com.kunuzalmihrab.app.ui.screens.ReciterScreen
import com.kunuzalmihrab.app.ui.screens.DuaScreen
import com.kunuzalmihrab.app.ui.screens.StoriesScreen
import com.kunuzalmihrab.app.ui.screens.GuideScreen
import com.kunuzalmihrab.app.ui.screens.AyahVideoScreen
import com.kunuzalmihrab.app.ui.screens.EncyclopediaCategoryScreen
import com.kunuzalmihrab.app.ui.screens.EncyclopediaScreen
import com.kunuzalmihrab.app.ui.screens.EncyclopediaTopicScreen
import com.kunuzalmihrab.app.ui.screens.HadithCollectionScreen
import com.kunuzalmihrab.app.ui.screens.HadithScreen
import com.kunuzalmihrab.app.ui.screens.MushafPageScreen
import com.kunuzalmihrab.app.ui.screens.MushafScreen
import com.kunuzalmihrab.app.ui.screens.GuidesScreen
import com.kunuzalmihrab.app.ui.screens.TopicsScreen
import com.kunuzalmihrab.app.ui.screens.TopicScreen
import com.kunuzalmihrab.app.ui.screens.StoryScreen
import com.kunuzalmihrab.app.ui.screens.DuasScreen
import com.kunuzalmihrab.app.ui.screens.RadioScreen
import com.kunuzalmihrab.app.ui.screens.SajdahScreen
import com.kunuzalmihrab.app.ui.screens.SourcesScreen
import com.kunuzalmihrab.app.ui.screens.RecitersScreen
import com.kunuzalmihrab.app.ui.screens.AudioReviewScreen
import com.kunuzalmihrab.app.ui.screens.HijriScreen
import com.kunuzalmihrab.app.ui.screens.KhatmaScreen
import com.kunuzalmihrab.app.ui.screens.NamesScreen
import com.kunuzalmihrab.app.ui.screens.TajweedScreen
import com.kunuzalmihrab.app.ui.screens.QiblaScreen
import com.kunuzalmihrab.app.ui.screens.QuizScreen
import com.kunuzalmihrab.app.ui.screens.SearchScreen
import com.kunuzalmihrab.app.ui.screens.PlayerScreen
import com.kunuzalmihrab.app.ui.screens.ReaderScreen
import com.kunuzalmihrab.app.ui.theme.Brand
import com.kunuzalmihrab.app.ui.theme.mihrabColors
import kotlinx.serialization.Serializable
import kotlinx.serialization.modules.SerializersModule
import kotlinx.serialization.modules.polymorphic
import kotlinx.serialization.modules.subclass

/** The five places the app opens into. Navigation 3 keys are typed and serializable. */
@Serializable
data object HomeKey : NavKey

@Serializable
data object QuranKey : NavKey

@Serializable
data object SearchKey : NavKey

@Serializable
data object LibraryKey : NavKey

@Serializable
data object MoreKey : NavKey

/** The index of every section that works. */
@Serializable
data object SectionsKey : NavKey

/** الحفظ والتسميع. */
@Serializable
data object MemorisationKey : NavKey

/** اختبر حفظك. */
@Serializable
data object QuizKey : NavKey

/** القبلة. */
@Serializable
data object QiblaKey : NavKey

/** ختمة القرآن. */
@Serializable
data object KhatmaKey : NavKey

/** التاريخ الهجري. */
@Serializable
data object HijriKey : NavKey

/** تعليم التجويد. */
@Serializable
data object TajweedKey : NavKey

/** أسماء الله الحسنى. */
@Serializable
data object NamesKey : NavKey

/** الأذكار. */
@Serializable
data object AdhkarKey : NavKey

/** مراجعة الصوت. */
@Serializable
data object AudioReviewKey : NavKey

/** دليل القرّاء. */
@Serializable
data object RecitersKey : NavKey

/** إذاعة القرآن. */
@Serializable
data object RadioKey : NavKey

/** السجدات. */
@Serializable
data object SajdahKey : NavKey

/** فيديو الآيات. */
@Serializable
data object AyahVideoKey : NavKey

/** الموسوعة. */
@Serializable
data object EncyclopediaKey : NavKey

/** One category of the encyclopedia. */
@Serializable
data class EncyclopediaCategoryKey(val id: String) : NavKey

/** One encyclopedia topic. */
@Serializable
data class EncyclopediaTopicKey(val slug: String) : NavKey

/** الأحاديث. */
@Serializable
data object HadithKey : NavKey

/** One hadith collection. */
@Serializable
data class HadithCollectionKey(val slug: String) : NavKey

/** المصحف صفحات. */
@Serializable
data object MushafKey : NavKey

/** One mushaf page. */
@Serializable
data class MushafPageKey(val page: Int) : NavKey

/** الأدلة والمقالات. */
@Serializable
data object GuidesKey : NavKey

/** One guide inside الأدلة والمقالات. */
@Serializable
data class GuideKey(val slug: String) : NavKey

/** مواضيع القرآن. */
@Serializable
data object TopicsKey : NavKey

/** One topic inside مواضيع القرآن. */
@Serializable
data class TopicKey(val slug: String) : NavKey

/** قصص القرآن. */
@Serializable
data object StoriesKey : NavKey

/** One story inside قصص القرآن. */
@Serializable
data class StoryKey(val slug: String) : NavKey

/** أدعية القرآن. */
@Serializable
data object DuasKey : NavKey

/** One du'a inside أدعية القرآن. */
@Serializable
data class DuaKey(val slug: String) : NavKey

/** المصادر. */
@Serializable
data object SourcesKey : NavKey

/** فهرس السور. */
@Serializable
data object FahrasKey : NavKey

/** الأجزاء. */
@Serializable
data object JuzKey : NavKey

/** One reciter's page inside دليل القرّاء. */
@Serializable
data class ReciterKey(val id: Int) : NavKey

/**
 * One surah, opened inside the Quran place. The number travels in the key, so the page restores; the
 * verse travels with it when the dashboard sends the reader back to where they stopped, and is 0 when
 * the surah is opened from the list and should start at the top.
 */
@Serializable
data class SurahKey(val number: Int, val ayah: Int = 0) : NavKey

/** One book from the library. The slug is the catalogue's own id. */
@Serializable
data class BookKey(val slug: String, val page: Int = 0) : NavKey

/** Listening to one surah, opened from the reader. */
@Serializable
data class PlayerKey(val surah: Int, val surahName: String, val reciterId: Int = 0, val startAyah: Int = 0) : NavKey

enum class Destination(val key: NavKey, val labelRes: Int, val icon: ImageVector) {
    Home(HomeKey, R.string.nav_home, Icons.Outlined.Home),
    Quran(QuranKey, R.string.nav_quran, Icons.Outlined.MenuBook),
    Search(SearchKey, R.string.nav_search, Icons.Outlined.Search),
    Library(LibraryKey, R.string.nav_library, Icons.Outlined.LocalLibrary),
    More(MoreKey, R.string.nav_more, Icons.Outlined.MoreHoriz),
}

/**
 * The keys are serializable, so the whole back stack survives the process being killed: this is what
 * `rememberNavBackStack` needs in order to restore it (the configuration names every key type).
 */
private val navConfiguration = SavedStateConfiguration {
    serializersModule = SerializersModule {
        polymorphic(NavKey::class) {
            subclass(HomeKey::class)
            subclass(QuranKey::class)
            subclass(SearchKey::class)
            subclass(LibraryKey::class)
            subclass(MoreKey::class)
            subclass(SectionsKey::class)
            subclass(MemorisationKey::class)
            subclass(QuizKey::class)
            subclass(QiblaKey::class)
            subclass(KhatmaKey::class)
            subclass(HijriKey::class)
            subclass(TajweedKey::class)
            subclass(NamesKey::class)
            subclass(AdhkarKey::class)
            subclass(AudioReviewKey::class)
            subclass(RecitersKey::class)
            subclass(ReciterKey::class)
            subclass(RadioKey::class)
            subclass(SajdahKey::class)
            subclass(SourcesKey::class)
            subclass(AyahVideoKey::class)
            subclass(EncyclopediaKey::class)
            subclass(EncyclopediaCategoryKey::class)
            subclass(EncyclopediaTopicKey::class)
            subclass(HadithKey::class)
            subclass(HadithCollectionKey::class)
            subclass(MushafKey::class)
            subclass(MushafPageKey::class)
            subclass(GuidesKey::class)
            subclass(GuideKey::class)
            subclass(TopicsKey::class)
            subclass(TopicKey::class)
            subclass(StoriesKey::class)
            subclass(StoryKey::class)
            subclass(DuasKey::class)
            subclass(DuaKey::class)
            subclass(FahrasKey::class)
            subclass(JuzKey::class)
            subclass(SurahKey::class)
            subclass(BookKey::class)
            subclass(PlayerKey::class)
        }
    }
}

/**
 * The shell: one saved back stack per place, and Navigation 3's NavDisplay over whichever stack is
 * showing. Leaving a place keeps its depth, so coming back to it lands where the reader left; back
 * pops only inside the place it was pressed in. All five stacks are saveable, so a killed app comes
 * back to the same place in the same place.
 */
@Composable
fun MihrabApp(startLink: String? = null) {
    var currentName by rememberSaveable { mutableStateOf(Destination.Home.name) }
    var showIntro by rememberSaveable { mutableStateOf(true) }
    var searchSeed by rememberSaveable { mutableStateOf("") }
    val currentTab = Destination.valueOf(currentName)
    val stacks = Destination.entries.map { rememberNavBackStack(navConfiguration, it.key) }
    val backStack = stacks[currentTab.ordinal]
    val colors = mihrabColors
    val haptics = LocalHapticFeedback.current
    val online = rememberOnline()

    fun goBack() {
        if (backStack.size > 1) backStack.removeAt(backStack.lastIndex)
    }

    fun openSurah(number: Int, ayah: Int = 0) {
        val quranStack = stacks[Destination.Quran.ordinal]
        quranStack.add(SurahKey(number, ayah))
        currentName = Destination.Quran.name
    }

    // A link from the icon's shortcuts, or any mihrab:// link: the shell reads it once and moves to
    // the place it names. The rules live in Links.kt so they can be tested without a phone.
    LaunchedEffect(startLink) {
        when (val target = parseMihrabLink(startLink)) {
            null -> Unit
            is MihrabTarget.Surah -> openSurah(target.number, target.ayah)
            is MihrabTarget.Book -> {
                stacks[Destination.Library.ordinal].add(BookKey(target.slug))
                currentName = Destination.Library.name
            }
            is MihrabTarget.Search -> {
                searchSeed = target.query
                currentName = Destination.Search.name
            }
            is MihrabTarget.Place -> if (target.name == "sections") {
                backStack.add(SectionsKey)
            } else currentName = when (target.name) {
                "quran" -> Destination.Quran.name
                "search" -> Destination.Search.name
                "library" -> Destination.Library.name
                "more" -> Destination.More.name
                else -> Destination.Home.name
            }
        }
    }

    BackHandler(enabled = backStack.size > 1) { goBack() }

    Box(Modifier.fillMaxSize()) {
    MihrabBackdrop()
    Scaffold(
        containerColor = Color.Transparent,
        bottomBar = {
            Column {
                // Reading, listening to downloaded audio and the books already on the phone all
                // work with no connection, so the strip says what waits instead of claiming the app
                // is broken.
                if (!online) OfflineBar()
                // A gold hairline is the only place the accent colour appears at rest; it marks the
                // edge of the shell the way the site's gold rule marks a section break.
                HorizontalDivider(thickness = 1.dp, color = Brand.Gold.copy(alpha = 0.35f))
                NavigationBar(
                    containerColor = colors.surface,
                    tonalElevation = 0.dp,
                ) {
                    Destination.entries.forEach { destination ->
                        val selected = destination == currentTab
                        NavigationBarItem(
                            selected = selected,
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = colors.primary,
                                selectedTextColor = colors.primary,
                                indicatorColor = Brand.Gold.copy(alpha = 0.30f),
                                unselectedIconColor = colors.textMuted,
                                unselectedTextColor = colors.textMuted,
                            ),
                            onClick = {
                                if (!selected) {
                                    haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    currentName = destination.name
                                }
                            },
                            icon = { Icon(destination.icon, contentDescription = null) },
                            label = { Text(stringResource(destination.labelRes)) },
                        )
                    }
                }
            }
        },
    ) { innerPadding ->
        NavDisplay(
            backStack = backStack,
            modifier = Modifier.padding(innerPadding),
            onBack = { goBack() },
            entryProvider = entryProvider {
                entry<HomeKey> {
                    ScreenEnter {
                    HomeScreen(
                        onOpenSurah = { number, ayah -> openSurah(number, ayah) },
                        onOpenPlayer = { surah, name ->
                            stacks[Destination.Quran.ordinal].add(PlayerKey(surah, name))
                            currentName = Destination.Quran.name
                        },
                        onOpenMore = { currentName = Destination.More.name },
                        onOpenSections = { backStack.add(SectionsKey) },
                        onOpenQuran = { currentName = Destination.Quran.name },
                        onOpenAdhkar = { stacks[Destination.More.ordinal].add(AdhkarKey); currentName = Destination.More.name },
                        onOpenQibla = { stacks[Destination.More.ordinal].add(QiblaKey); currentName = Destination.More.name },
                    )
                    }
                }
                entry<QuranKey> {
                    ScreenEnter { QuranScreen(onOpenSurah = { number -> backStack.add(SurahKey(number)) }) }
                }
                entry<SearchKey> {
                    ScreenEnter {
                        SearchScreen(
                            initialQuery = searchSeed,
                            onOpenSurah = { number, ayah -> backStack.add(SurahKey(number, ayah)) },
                            onOpenBook = { slug -> backStack.add(BookKey(slug)) },
                        )
                    }
                }
                entry<LibraryKey> {
                    ScreenEnter {
                        LibraryScreen(onOpenBook = { book, page -> backStack.add(BookKey(book.slug, page)) })
                    }
                }
                entry<MoreKey> { ScreenEnter { MoreScreen() } }
                entry<SectionsKey> {
                    ScreenEnter {
                        SectionsScreen(
                            onBack = { goBack() },
                            onOpenSearch = { currentName = Destination.Search.name },
                            onOpenMemorisation = { backStack.add(MemorisationKey) },
                            onOpenQuiz = { backStack.add(QuizKey) },
                            onOpenQibla = { backStack.add(QiblaKey) },
                            onOpenKhatma = { backStack.add(KhatmaKey) },
                            onOpenHijri = { backStack.add(HijriKey) },
                            onOpenTajweed = { backStack.add(TajweedKey) },
                            onOpenNames = { backStack.add(NamesKey) },
                            onOpenAdhkar = { backStack.add(AdhkarKey) },
                            onOpenAudioReview = { backStack.add(AudioReviewKey) },
                            onOpenReciters = { backStack.add(RecitersKey) },
                            onOpenRadio = { backStack.add(RadioKey) },
                            onOpenFahras = { backStack.add(FahrasKey) },
                            onOpenJuz = { backStack.add(JuzKey) },
                            onOpenSajdah = { backStack.add(SajdahKey) },
                            onOpenSources = { backStack.add(SourcesKey) },
                            onOpenDuas = { backStack.add(DuasKey) },
                            onOpenStories = { backStack.add(StoriesKey) },
                            onOpenTopics = { backStack.add(TopicsKey) },
                            onOpenGuides = { backStack.add(GuidesKey) },
                            onOpenMushaf = { backStack.add(MushafKey) },
                            onOpenHadith = { backStack.add(HadithKey) },
                            onOpenEncyclopedia = { backStack.add(EncyclopediaKey) },
                            onOpenAyahVideo = { backStack.add(AyahVideoKey) },
                            onOpenQuran = { currentName = Destination.Quran.name },
                            onOpenLibrary = { currentName = Destination.Library.name },
                        )
                    }
                }
                entry<QuizKey> { ScreenEnter { QuizScreen(onBack = { goBack() }) } }
                entry<QiblaKey> { ScreenEnter { QiblaScreen(onBack = { goBack() }) } }
                entry<AudioReviewKey> { ScreenEnter { AudioReviewScreen(onBack = { goBack() }) } }
                entry<RadioKey> { ScreenEnter { RadioScreen(onBack = { goBack() }) } }
                entry<RecitersKey> {
                    ScreenEnter { RecitersScreen(onBack = { goBack() }, onOpenReciter = { backStack.add(ReciterKey(it)) }) }
                }
                entry<ReciterKey> { key ->
                    ScreenEnter {
                        ReciterScreen(
                            id = key.id,
                            onBack = { goBack() },
                            onOpenPlayer = { surah, name, reciterId ->
                                backStack.add(PlayerKey(surah, name, reciterId))
                            },
                        )
                    }
                }
                entry<FahrasKey> {
                    ScreenEnter {
                        FahrasScreen(
                            onBack = { goBack() },
                            onOpenSurah = { number, ayah ->
                                stacks[Destination.Quran.ordinal].add(SurahKey(number, ayah))
                                currentName = Destination.Quran.name
                            },
                        )
                    }
                }
                entry<SajdahKey> {
                    ScreenEnter {
                        SajdahScreen(
                            onBack = { goBack() },
                            onOpenSurah = { number, ayah ->
                                stacks[Destination.Quran.ordinal].add(SurahKey(number, ayah))
                                currentName = Destination.Quran.name
                            },
                        )
                    }
                }
                entry<SourcesKey> { ScreenEnter { SourcesScreen(onBack = { goBack() }) } }
                entry<AyahVideoKey> { ScreenEnter { AyahVideoScreen(onBack = { goBack() }) } }
                entry<EncyclopediaKey> {
                    ScreenEnter {
                        EncyclopediaScreen(
                            onBack = { goBack() },
                            onOpenCategory = { backStack.add(EncyclopediaCategoryKey(it)) },
                        )
                    }
                }
                entry<EncyclopediaCategoryKey> { key ->
                    ScreenEnter {
                        EncyclopediaCategoryScreen(
                            id = key.id,
                            onBack = { goBack() },
                            onOpenTopic = { backStack.add(EncyclopediaTopicKey(it)) },
                        )
                    }
                }
                entry<EncyclopediaTopicKey> { key ->
                    ScreenEnter {
                        EncyclopediaTopicScreen(
                            slug = key.slug,
                            onBack = { goBack() },
                            onOpenQuranTopic = { backStack.add(TopicKey(it)) },
                            onOpenHadith = { backStack.add(HadithCollectionKey(it)) },
                            onOpenBook = { backStack.add(BookKey(it)) },
                        )
                    }
                }
                entry<HadithKey> {
                    ScreenEnter {
                        HadithScreen(onBack = { goBack() }, onOpenCollection = { backStack.add(HadithCollectionKey(it)) })
                    }
                }
                entry<HadithCollectionKey> { key ->
                    ScreenEnter { HadithCollectionScreen(slug = key.slug, onBack = { goBack() }) }
                }
                entry<MushafKey> {
                    ScreenEnter { MushafScreen(onBack = { goBack() }, onOpenPage = { backStack.add(MushafPageKey(it)) }) }
                }
                entry<MushafPageKey> { key ->
                    ScreenEnter {
                        MushafPageScreen(
                            page = key.page,
                            onBack = { goBack() },
                            onOpenSurah = { number, ayah ->
                                stacks[Destination.Quran.ordinal].add(SurahKey(number, ayah))
                                currentName = Destination.Quran.name
                            },
                        )
                    }
                }
                entry<GuidesKey> {
                    ScreenEnter { GuidesScreen(onBack = { goBack() }, onOpenGuide = { backStack.add(GuideKey(it)) }) }
                }
                entry<GuideKey> { key ->
                    ScreenEnter { GuideScreen(slug = key.slug, onBack = { goBack() }) }
                }
                entry<TopicsKey> {
                    ScreenEnter { TopicsScreen(onBack = { goBack() }, onOpenTopic = { backStack.add(TopicKey(it)) }) }
                }
                entry<TopicKey> { key ->
                    ScreenEnter {
                        TopicScreen(
                            slug = key.slug,
                            onBack = { goBack() },
                            onOpenSurah = { number, ayah ->
                                stacks[Destination.Quran.ordinal].add(SurahKey(number, ayah))
                                currentName = Destination.Quran.name
                            },
                        )
                    }
                }
                entry<StoriesKey> {
                    ScreenEnter { StoriesScreen(onBack = { goBack() }, onOpenStory = { backStack.add(StoryKey(it)) }) }
                }
                entry<StoryKey> { key ->
                    ScreenEnter {
                        StoryScreen(
                            slug = key.slug,
                            onBack = { goBack() },
                            onOpenSurah = { number, ayah ->
                                stacks[Destination.Quran.ordinal].add(SurahKey(number, ayah))
                                currentName = Destination.Quran.name
                            },
                        )
                    }
                }
                entry<DuasKey> {
                    ScreenEnter { DuasScreen(onBack = { goBack() }, onOpenDua = { backStack.add(DuaKey(it)) }) }
                }
                entry<DuaKey> { key ->
                    ScreenEnter {
                        DuaScreen(
                            slug = key.slug,
                            onBack = { goBack() },
                            onOpenSurah = { number, ayah ->
                                stacks[Destination.Quran.ordinal].add(SurahKey(number, ayah))
                                currentName = Destination.Quran.name
                            },
                        )
                    }
                }
                entry<JuzKey> {
                    ScreenEnter {
                        JuzScreen(
                            onBack = { goBack() },
                            onOpenSurah = { number, ayah ->
                                stacks[Destination.Quran.ordinal].add(SurahKey(number, ayah))
                                currentName = Destination.Quran.name
                            },
                        )
                    }
                }
                entry<AdhkarKey> { ScreenEnter { AdhkarScreen(onBack = { goBack() }) } }
                entry<NamesKey> { ScreenEnter { NamesScreen(onBack = { goBack() }) } }
                entry<TajweedKey> { ScreenEnter { TajweedScreen(onBack = { goBack() }) } }
                entry<HijriKey> { ScreenEnter { HijriScreen(onBack = { goBack() }) } }
                entry<KhatmaKey> {
                    ScreenEnter {
                        KhatmaScreen(
                            onBack = { goBack() },
                            onResume = { number, ayah -> openSurah(number, ayah) },
                        )
                    }
                }
                entry<MemorisationKey> {
                    ScreenEnter {
                        MemorisationScreen(
                            onBack = { goBack() },
                            onListen = { number, name ->
                                stacks[Destination.Quran.ordinal].add(PlayerKey(number, name))
                                currentName = Destination.Quran.name
                            },
                        )
                    }
                }
                entry<SurahKey> { key ->
                    ReaderScreen(
                        number = key.number,
                        startAyah = key.ayah,
                        onBack = { goBack() },
                        onListen = { name, reciterId -> backStack.add(PlayerKey(key.number, name, reciterId)) },
                        // استمع من هنا on a verse: the player opens on that verse and starts there.
                        onPlayVerse = { name, ayah ->
                            backStack.add(PlayerKey(key.number, name, 0, ayah))
                        },
                        onOpenSurah = { chosen -> openSurah(chosen) },
                    )
                }
                entry<BookKey> { key ->
                    ScreenEnter {
                        BookReaderScreen(slug = key.slug, startPage = key.page, onBack = { goBack() })
                    }
                }
                entry<PlayerKey> { key ->
                    ScreenEnter {
                        PlayerScreen(
                            surah = key.surah,
                            surahName = key.surahName,
                            onBack = { goBack() },
                            startReciterId = key.reciterId,
                            startAyah = key.startAyah,
                        )
                    }
                }
            },
        )
    }
        if (showIntro) BrandIntro(onDone = { showIntro = false })
    }
}
