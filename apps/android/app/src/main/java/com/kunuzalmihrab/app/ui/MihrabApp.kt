package com.kunuzalmihrab.app.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LocalLibrary
import androidx.compose.material.icons.outlined.MenuBook
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringResource
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.ui.NavDisplay
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.ui.screens.HomeScreen
import com.kunuzalmihrab.app.ui.screens.LibraryScreen
import com.kunuzalmihrab.app.ui.screens.MoreScreen
import com.kunuzalmihrab.app.ui.screens.QuranScreen
import com.kunuzalmihrab.app.ui.screens.SearchScreen
import kotlinx.serialization.Serializable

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

enum class Destination(val key: NavKey, val labelRes: Int, val icon: ImageVector) {
    Home(HomeKey, R.string.nav_home, Icons.Outlined.Home),
    Quran(QuranKey, R.string.nav_quran, Icons.Outlined.MenuBook),
    Search(SearchKey, R.string.nav_search, Icons.Outlined.Search),
    Library(LibraryKey, R.string.nav_library, Icons.Outlined.LocalLibrary),
    More(MoreKey, R.string.nav_more, Icons.Outlined.MoreHoriz),
}

/**
 * The shell: one Navigation 3 back stack per place, so moving between places never loses where the
 * reader was, and the phone's back gesture walks each place's own history.
 */
@Composable
fun MihrabApp() {
    var currentName by rememberSaveable { mutableStateOf(Destination.Home.name) }
    val currentTab = Destination.valueOf(currentName)
    val stacks = remember { Destination.entries.associateWith { tab -> mutableStateListOf(tab.key) } }
    val stack = stacks.getValue(currentTab)
    val haptics = LocalHapticFeedback.current

    fun goBack() {
        if (stack.size > 1) stack.removeAt(stack.lastIndex)
    }

    BackHandler(enabled = stack.size > 1) { goBack() }

    Scaffold(
        bottomBar = {
            NavigationBar {
                Destination.entries.forEach { destination ->
                    val selected = destination == currentTab
                    NavigationBarItem(
                        selected = selected,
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
        },
    ) { innerPadding ->
        NavDisplay(
            backStack = stack,
            modifier = Modifier.padding(innerPadding),
            onBack = { goBack() },
            entryProvider = entryProvider {
                entry<HomeKey> { HomeScreen() }
                entry<QuranKey> { QuranScreen() }
                entry<SearchKey> { SearchScreen() }
                entry<LibraryKey> { LibraryScreen() }
                entry<MoreKey> { MoreScreen() }
            },
        )
    }
}
