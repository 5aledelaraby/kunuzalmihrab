package com.kunuzalmihrab.app.data.content

import android.content.Context
import android.util.Log
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** One hadith, with the number his page gives it. */
data class Hadith(val number: Int, val text: String)

/** One of his ten collections, and how many hadiths it holds. */
data class HadithCollection(val slug: String, val title: String, val count: Int)

/**
 * الأحاديث: his ten collections with their own numbering.
 *
 * Each collection ships as one gzipped line per hadith, `number<TAB>text`. It used to ship as a JSON
 * object and the screen opened empty on the phone: parsing a megabyte of Arabic into thousands of
 * JSON objects in one go is the kind of thing that fails quietly when memory is short. Lines are read
 * once and split one at a time, so the cost is the text itself and nothing more, and every read says
 * in the log what it got.
 */
class HadithRepository(private val context: Context) {

    private var indexCache: List<HadithCollection>? = null
    private val lines = mutableMapOf<String, List<String>>()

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
        }.getOrElse { error ->
            Log.i(TAG, "index unreadable: ${error.javaClass.simpleName} ${error.message}")
            emptyList()
        }.also { indexCache = it }
    }

    /**
     * Every hadith of one collection, in his order. The list splits a line only when the screen asks
     * for that row, so opening صحيح البخاري does not build 7,548 objects before it can draw.
     */
    suspend fun hadiths(slug: String): List<Hadith> = withContext(Dispatchers.IO) {
        val source = readLines(slug)
        val cache = arrayOfNulls<Hadith>(source.size)
        object : AbstractList<Hadith>() {
            override val size: Int get() = source.size
            override fun get(index: Int): Hadith {
                cache[index]?.let { return it }
                val parsed = toHadith(source[index]) ?: Hadith(number = index + 1, text = source[index])
                cache[index] = parsed
                return parsed
            }
        }
    }

    /** One hadith by its place in the file, for a list that should not hold all of them at once. */
    suspend fun hadithAt(slug: String, position: Int): Hadith? = withContext(Dispatchers.IO) {
        readLines(slug).getOrNull(position)?.let { toHadith(it) }
    }

    suspend fun count(slug: String): Int = withContext(Dispatchers.IO) { readLines(slug).size }

    suspend fun collection(slug: String): HadithCollection? = collections().firstOrNull { it.slug == slug }

    private fun readLines(slug: String): List<String> {
        lines[slug]?.let { return it }
        val started = System.currentTimeMillis()
        Log.i(TAG, "reading content/hadith-$slug")
        val read = runCatching {
            val stream = AssetText.open(context, "content/hadith-$slug", TAG)
                ?: error("no asset content/hadith-$slug.txt")
            stream.bufferedReader().use { reader -> reader.readLines() }
                .filter { it.isNotBlank() }
        }.getOrElse { error ->
            Log.i(TAG, "$slug unreadable: ${error.javaClass.simpleName} ${error.message}")
            emptyList()
        }
        Log.i(
            TAG,
            "$slug ${read.size} hadiths in ${System.currentTimeMillis() - started} ms",
        )
        lines[slug] = read
        return read
    }

    private fun toHadith(line: String): Hadith? {
        val cut = line.indexOf('\t')
        if (cut <= 0) return null
        val number = line.substring(0, cut).toIntOrNull() ?: return null
        return Hadith(number = number, text = line.substring(cut + 1))
    }

    private companion object {
        const val TAG = "mihrab.hadith"
    }
}
