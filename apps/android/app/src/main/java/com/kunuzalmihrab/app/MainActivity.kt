package com.kunuzalmihrab.app

import android.content.Context
import android.content.res.Configuration
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.data.prefs.AppSettings
import com.kunuzalmihrab.app.data.prefs.SettingsRepository
import com.kunuzalmihrab.app.ui.MihrabApp
import com.kunuzalmihrab.app.ui.theme.MihrabTheme
import org.koin.core.component.KoinComponent
import java.util.Locale
import org.koin.core.component.inject

class MainActivity : ComponentActivity(), KoinComponent {

    private val settings: SettingsRepository by inject()

    /**
     * Arabic is the app's own language, so it is applied here whatever the phone is set to; the
     * choice made in More is stored and wins. Setting the locale on the configuration is what makes
     * the whole layout run right to left, insets and gestures included.
     */
    override fun attachBaseContext(newBase: Context) {
        // Read from the small mirror SettingsRepository writes, not from DataStore: this runs on the
        // main thread before the first frame, and blocking it on a file read is what made cold start
        // slower than it needed to be.
        val language = newBase.getSharedPreferences("mihrab_language", Context.MODE_PRIVATE)
            .getString("language", "ar") ?: "ar"
        val locale = Locale.forLanguageTag(language)
        val configuration = Configuration(newBase.resources.configuration)
        configuration.setLocale(locale)
        configuration.setLayoutDirection(locale)
        super.attachBaseContext(newBase.createConfigurationContext(configuration))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        // The system splash (brand ground and mark) hands over to the Compose shell.
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            val current by settings.settings.collectAsStateWithLifecycle(initialValue = AppSettings())
            MihrabTheme(theme = current.theme) {
                MihrabApp()
            }
        }
    }
}
