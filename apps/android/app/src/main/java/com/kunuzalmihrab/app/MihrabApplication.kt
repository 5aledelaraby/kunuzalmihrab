package com.kunuzalmihrab.app

import android.app.Application
import com.kunuzalmihrab.app.di.appModule
import org.koin.android.ext.koin.androidContext
import org.koin.core.context.startKoin

/**
 * Koin holds the app's dependencies. It is pure Kotlin with no annotation processing, which keeps the
 * build independent of the Kotlin/AGP coupling that Hilt's compiler brings.
 */
class MihrabApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        startKoin {
            androidContext(this@MihrabApplication)
            modules(appModule)
        }
    }
}
