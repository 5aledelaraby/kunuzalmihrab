package com.kunuzalmihrab.app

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
import org.koin.core.component.inject

class MainActivity : ComponentActivity(), KoinComponent {

    private val settings: SettingsRepository by inject()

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
