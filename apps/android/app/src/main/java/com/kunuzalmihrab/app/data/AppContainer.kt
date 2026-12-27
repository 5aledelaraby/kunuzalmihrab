package com.kunuzalmihrab.app.data

import android.content.Context
import com.kunuzalmihrab.app.data.local.MihrabDatabase
import com.kunuzalmihrab.app.data.prefs.SettingsRepository

/**
 * The app's dependencies, built once and handed down. Explicit constructor injection keeps the graph
 * readable while it is small; a DI framework can replace this without touching the screens.
 */
interface AppContainer {
    val settings: SettingsRepository
    val database: MihrabDatabase
}

class DefaultAppContainer(private val context: Context) : AppContainer {
    override val settings: SettingsRepository by lazy { SettingsRepository(context) }
    override val database: MihrabDatabase by lazy { MihrabDatabase.get(context) }
}
