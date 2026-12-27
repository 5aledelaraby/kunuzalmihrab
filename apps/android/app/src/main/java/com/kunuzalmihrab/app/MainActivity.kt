package com.kunuzalmihrab.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kunuzalmihrab.app.data.AppSettings
import com.kunuzalmihrab.app.ui.MihrabApp
import com.kunuzalmihrab.app.ui.theme.MihrabTheme

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        // The system splash (brand ground and mark) hands over to the Compose shell.
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val container = (application as MihrabApplication).container

        setContent {
            val settings by container.settings.settings.collectAsStateWithLifecycle(initialValue = AppSettings())
            MihrabTheme(theme = settings.theme) {
                MihrabApp(container = container)
            }
        }
    }
}
