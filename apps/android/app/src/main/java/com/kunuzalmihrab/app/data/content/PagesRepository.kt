package com.kunuzalmihrab.app.data.content

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/**
 * المصحف صفحات: which verses stand on each of the 604 pages. Only the division travels; the words are
 * read from the Quran already on the phone.
 */
class PagesRepository(private val context: Context) {

    private var cache: Map<Int, List<Pair<Int, Int>>>? = null

    suspend fun pages(): Map<Int, List<Pair<Int, Int>>> = withContext(Dispatchers.IO) {
        cache ?: runCatching {
            val rows = JSONObject(read()).getJSONArray("pages")
            (0 until rows.length()).associate { index ->
                val row = rows.getJSONObject(index)
                val refs = row.getJSONArray("verses")
                row.getInt("page") to (0 until refs.length()).map { position ->
                    val ref = refs.getJSONArray(position)
                    ref.getInt(0) to ref.getInt(1)
                }
            }
        }.getOrDefault(emptyMap()).also { cache = it }
    }

    suspend fun page(number: Int): List<Pair<Int, Int>> = pages()[number].orEmpty()

    private fun read(): String =
        context.assets.open("content/pages.json").bufferedReader().use { it.readText() }
}
