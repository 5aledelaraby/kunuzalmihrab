package com.kunuzalmihrab.app.ui

import android.net.Uri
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
import com.kunuzalmihrab.app.ui.components.OfflineBar
import com.kunuzalmihrab.app.ui.components.rememberOnline
import com.kunuzalmihrab.app.ui.screens.HomeScreen
import com.kunuzalmihrab.app.ui.screens.BookReaderScreen
import com.kunuzalmihrab.app.ui.screens.LibraryScreen
import com.kunuzalmihrab.app.ui.screens.MoreScreen
import com.kunuzalmihrab.app.ui.screens.QuranScreen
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
data class PlayerKey(val surah: Int, val surahName: String) : NavKey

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
    // the place it names. An unreadable link is ignored rather than landing somewhere arbitrary.
    LaunchedEffect(startLink) {
        val uri = startLink?.let { runCatching { Uri.parse(it) }.getOrNull() } ?: return@LaunchedEffect
        if (uri.scheme != "mihrab") return@LaunchedEffect
        when (uri.host) {
            "surah" -> {
                val number = uri.pathSegments.firstOrNull()?.toIntOrNull() ?: return@LaunchedEffect
                val ayah = uri.getQueryParameter("ayah")?.toIntOrNull() ?: 0
                openSurah(number, ayah)
            }
            "book" -> {
                val slug = uri.pathSegments.firstOrNull() ?: return@LaunchedEffect
                stacks[Destination.Library.ordinal].add(BookKey(slug))
                currentName = Destination.Library.name
            }
            "quran" -> currentName = Destination.Quran.name
            "library" -> currentName = Destination.Library.name
            "more" -> currentName = Destination.More.name
            else -> Unit
        }
    }

    BackHandler(enabled = backStack.size > 1) { goBack() }

    Box(Modifier.fillMaxSize()) {
    Scaffold(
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
                entry<HomeKey> { HomeScreen(onOpenSurah = { number, ayah -> openSurah(number, ayah) }) }
                entry<QuranKey> { QuranScreen(onOpenSurah = { number -> backStack.add(SurahKey(number)) }) }
                entry<SearchKey> { SearchScreen() }
                entry<LibraryKey> {
                    LibraryScreen(onOpenBook = { book, page -> backStack.add(BookKey(book.slug, page)) })
                }
                entry<MoreKey> { MoreScreen() }
                entry<SurahKey> { key ->
                    ReaderScreen(
                        number = key.number,
                        startAyah = key.ayah,
                        onBack = { goBack() },
                        onListen = { name -> backStack.add(PlayerKey(key.number, name)) },
                    )
                }
                entry<BookKey> { key ->
                    BookReaderScreen(slug = key.slug, startPage = key.page, onBack = { goBack() })
                }
                entry<PlayerKey> { key ->
                    PlayerScreen(surah = key.surah, surahName = key.surahName, onBack = { goBack() })
                }
            },
        )
    }
        if (showIntro) BrandIntro(onDone = { showIntro = false })
    }
}
