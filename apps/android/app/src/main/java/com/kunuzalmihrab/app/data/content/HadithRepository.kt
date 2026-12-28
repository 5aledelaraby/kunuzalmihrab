package com.kunuzalmihrab.app.data.content

import android.content.Context
import java.util.zip.GZIPInputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** One hadith, with the number his page gives it. */
data class Hadith(val number: Int, val text: String)

/** One of his ten collections, and how many hadiths it holds. */
data class HadithCollection(val slug: String, val title: String, val count: Int)

/**
 * الأحاديث: his ten collections with their own numbering. Each collection is its own gzipped file, so
 * opening صحيح البخاري does not parse the other nine on the phone.
 */
class HadithRepository(private val context: Context) {

    private var indexCache: List<HadithCollection>? = null
    private val loaded = mutableMapOf<String, List<Hadith>>()

    suspend fun collections(): List<HadithCollection> = withContext(Dispatchers.IO) {
        indexCache ?: runCatching {
            val body = context.assets.open("content/hadith.json").bufferedReader().use { it.readText() }
            val rows = JSONObject(body).getJSONArray("collections")
            (0 until rows.length()).map { index ->
                val row = rows.getJSONObject(index)
                HadithCollection(
                    slug = row.getString("slug"),
                    title = row.getString("title"),
                    count = row.optInt("count"),
                )
            }
        }.getOrDefault(emptyList()).also { indexCache = it }
    }

    suspend fun hadiths(slug: String): List<Hadith> = withContext(Dispatchers.IO) {
        loaded[slug] ?: runCatching {
            val stream = GZIPInputStream(context.assets.open("content/hadith-$slug.json.gz"))
            val body = stream.bufferedReader().use { it.readText() }
            val rows = JSONObject(body).getJSONArray("hadiths")
            (0 until rows.length()).map { index ->
                val row = rows.getJSONObject(index)
                Hadith(number = row.getInt("n"), text = row.getString("text"))
            }
        }.getOrDefault(emptyList()).also { loaded[slug] = it }
    }

    suspend fun collection(slug: String): HadithCollection? = collections().firstOrNull { it.slug == slug }
}
