package com.kunuzalmihrab.app.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * The surah list, read from the bundled database. There is no network path: the list is on the
 * device from the first open.
 */
class QuranRepository(private val store: QuranStore) {

    suspend fun surahs(): List<SurahRow> =
        withContext(Dispatchers.IO) { runCatching { store.surahs() }.getOrDefault(emptyList()) }

    suspend fun surah(number: Int): SurahRow? =
        withContext(Dispatchers.IO) { runCatching { store.surah(number) }.getOrNull() }
}
