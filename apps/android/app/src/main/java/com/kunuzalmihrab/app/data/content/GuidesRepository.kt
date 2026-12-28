package com.kunuzalmihrab.app.data.content

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** One block of a guide: a heading and the lines under it. */
data class GuideBlock(val heading: String, val lines: List<String>)

/** One article from his guides page. */
data class Guide(val slug: String, val title: String, val lead: String, val blocks: List<GuideBlock>)

/**
 * الأدلة والمقالات: his six guides, as they are written. The app reads them; it does not rewrite them.
 */
class GuidesRepository(private val context: Context) {

    private var cache: List<Guide>? = null

    suspend fun all(): List<Guide> = withContext(Dispatchers.IO) {
        cache ?: runCatching {
            val rows = JSONObject(read()).getJSONArray("guides")
            (0 until rows.length()).map { index ->
                val row = rows.getJSONObject(index)
                val blocks = row.getJSONArray("blocks")
                Guide(
                    slug = row.getString("slug"),
                    title = row.getString("title"),
                    lead = row.optString("lead"),
                    blocks = (0 until blocks.length()).map { position ->
                        val block = blocks.getJSONObject(position)
                        val lines = block.optJSONArray("lines")
                        GuideBlock(
                            heading = block.optString("heading"),
                            lines = if (lines == null) emptyList() else (0 until lines.length()).map { lines.getString(it) },
                        )
                    },
                )
            }
        }.getOrDefault(emptyList()).also { cache = it }
    }

    suspend fun guide(slug: String): Guide? = all().firstOrNull { it.slug == slug }

    private fun read(): String =
        context.assets.open("content/guides.json").bufferedReader().use { it.readText() }
}
