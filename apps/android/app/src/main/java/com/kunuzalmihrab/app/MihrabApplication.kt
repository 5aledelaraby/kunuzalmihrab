package com.kunuzalmihrab.app

import android.app.Application
import com.kunuzalmihrab.app.data.AppContainer
import com.kunuzalmihrab.app.data.DefaultAppContainer

/**
 * The application object holds the one container of app-wide dependencies. Phase 2 keeps the graph
 * small and explicit; it grows with the data layer in the phases that follow.
 */
class MihrabApplication : Application() {

    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = DefaultAppContainer(this)
    }
}
