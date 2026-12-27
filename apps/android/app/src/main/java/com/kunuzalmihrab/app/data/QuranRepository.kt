package com.kunuzalmihrab.app.data

import com.kunuzalmihrab.app.data.local.SurahDao
import com.kunuzalmihrab.app.data.local.SurahEntity
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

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
            val array = JSONObject(body).optJSONArray("data") ?: JSONArray()
            val rows = (0 until array.length()).map { index ->
                val row = array.getJSONObject(index)
                val pages = row.optJSONArray("pages")
                SurahEntity(
                    number = row.getInt("number"),
                    nameArabic = row.getString("nameArabic"),
                    nameSimple = row.optString("nameSimple"),
                    revelationPlace = row.optString("revelationPlace"),
                    versesCount = row.optInt("versesCount"),
                    pageStart = pages?.optInt(0) ?: 0,
                    pageEnd = pages?.optInt((pages.length() - 1).coerceAtLeast(0)) ?: 0,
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
