package com.kunuzalmihrab.app.ui

import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.stringResource
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.data.AppContainer
import com.kunuzalmihrab.app.ui.screens.HomeScreen
import com.kunuzalmihrab.app.ui.screens.LibraryScreen
import com.kunuzalmihrab.app.ui.screens.MoreScreen
import com.kunuzalmihrab.app.ui.screens.QuranScreen
import com.kunuzalmihrab.app.ui.screens.SearchScreen
import com.kunuzalmihrab.app.ui.theme.Motion

/** The five places the app opens into. Each one keeps its own back stack and its own scroll. */
enum class Destination(val route: String, val labelRes: Int, val icon: ImageVector) {
    Home("home", R.string.nav_home, Icons.Outlined.Home),
    Quran("quran", R.string.nav_quran, Icons.Outlined.MenuBook),
    Search("search", R.string.nav_search, Icons.Outlined.Search),
    Library("library", R.string.nav_library, Icons.Outlined.LocalLibrary),
    More("more", R.string.nav_more, Icons.Outlined.MoreHoriz),
}

@Composable
fun MihrabApp(container: AppContainer) {
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = backStackEntry?.destination
    val haptics = LocalHapticFeedback.current

    Scaffold(
        bottomBar = {
            NavigationBar {
                Destination.entries.forEach { destination ->
                    val selected = currentDestination?.hierarchy?.any { it.route == destination.route } == true
                    NavigationBarItem(
                        selected = selected,
                        onClick = {
                            if (!selected) haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            navController.navigate(destination.route) {
                                popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                                launchSingleTop = true
                                restoreState = true
                            }
                        },
                        icon = { Icon(destination.icon, contentDescription = null) },
                        label = { Text(stringResource(destination.labelRes)) },
                    )
                }
            }
        },
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = Destination.Home.route,
            modifier = Modifier.padding(innerPadding),
            enterTransition = {
                fadeIn(tween(Motion.Normal, easing = Motion.Easing)) +
                    slideInHorizontally(tween(Motion.Normal, easing = Motion.Easing)) { it / 16 }
            },
            exitTransition = { fadeOut(tween(Motion.Fast)) },
            popEnterTransition = { fadeIn(tween(Motion.Normal, easing = Motion.Easing)) },
            popExitTransition = {
                fadeOut(tween(Motion.Fast)) +
                    slideOutHorizontally(tween(Motion.Fast)) { it / 16 }
            },
        ) {
            composable(Destination.Home.route) { HomeScreen() }
            composable(Destination.Quran.route) { QuranScreen() }
            composable(Destination.Search.route) { SearchScreen() }
            composable(Destination.Library.route) { LibraryScreen() }
            composable(Destination.More.route) { MoreScreen(container = container) }
        }
    }
}
