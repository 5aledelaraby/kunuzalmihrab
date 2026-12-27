package com.kunuzalmihrab.app.data

import com.kunuzalmihrab.app.data.local.SurahDao
import com.kunuzalmihrab.app.data.local.SurahEntity
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable
private data class SurahDto(
    val number: Int,
    val nameArabic: String,
    val nameSimple: String,
    val revelationPlace: String,
    val versesCount: Int,
    val pages: List<Int> = emptyList(),
)

@Serializable
private data class SurahEnvelope(val data: List<SurahDto> = emptyList())

/**
 * The surah list comes from the site's own public API once, then lives in Room, so the list opens
 * without a network afterwards. Only metadata is fetched: no Quran text, which stays for the reader
 * phase and its own download.
 */
class QuranRepository(private val dao: SurahDao) {

    val surahs: Flow<List<SurahEntity>> = dao.observeAll()

    fun surah(number: Int): Flow<SurahEntity?> = dao.observeOne(number)

    suspend fun syncIfEmpty(): Result<Int> = withContext(Dispatchers.IO) {
        runCatching {
            if (dao.count() > 0) return@runCatching dao.count()
            val body = URL(ENDPOINT).openConnection().let { connection ->
                connection.connectTimeout = 15_000
                connection.readTimeout = 20_000
                (connection as java.net.HttpURLConnection).requestMethod = "GET"
                connection.getInputStream().bufferedReader().use { it.readText() }
            }
            val envelope = Json { ignoreUnknownKeys = true }.decodeFromString<SurahEnvelope>(body)
            val rows = envelope.data.map { dto ->
                SurahEntity(
                    number = dto.number,
                    nameArabic = dto.nameArabic,
                    nameSimple = dto.nameSimple,
                    revelationPlace = dto.revelationPlace,
                    versesCount = dto.versesCount,
                    pageStart = dto.pages.firstOrNull() ?: 0,
                    pageEnd = dto.pages.lastOrNull() ?: 0,
                )
            }
            dao.upsertAll(rows)
            rows.size
        }
    }

    private companion object {
        const val ENDPOINT = "https://kunuzalmihrab.com/v1/quran/surahs"
    }
}
