package com.kunuzalmihrab.app

import android.app.Application
import dagger.hilt.android.HiltAndroidApp

/** Hilt builds the dependency graph once for the whole app; see di/AppModule.kt. */
@HiltAndroidApp
class MihrabApplication : Application()
