package com.kunuzalmihrab.app.ui

/**
 * What a mihrab:// link asks the app to open. It is parsed away from the composable so the rules can
 * be tested without a phone: a link that names nothing usable returns null and the app stays where it
 * was, which is better than landing somewhere arbitrary.
 */
sealed interface MihrabTarget {
    data class Surah(val number: Int, val ayah: Int = 0) : MihrabTarget

    data class Book(val slug: String) : MihrabTarget

    data class Place(val name: String) : MihrabTarget

    /** The search place, with the words already in the field: what the audit and a shared link use. */
    data class Search(val query: String) : MihrabTarget
}

private val places = setOf("home", "quran", "search", "library", "more", "sections")

fun parseMihrabLink(link: String?): MihrabTarget? {
    val trimmed = link?.trim().orEmpty()
    if (!trimmed.startsWith("mihrab://", ignoreCase = true)) return null
    val rest = trimmed.substringAfter("://")
    val authority = rest.substringBefore('/').substringBefore('?').lowercase()
    val path = rest.substringAfter('/', "").substringBefore('?')
    val query = rest.substringAfter('?', "")
    fun parameter(name: String): String? = query.split('&')
        .map { it.split('=', limit = 2) }
        .firstOrNull { it.size == 2 && it[0] == name }
        ?.get(1)

    return when {
        authority == "surah" -> {
            val number = path.trim('/').toIntOrNull() ?: return null
            if (number !in 1..114) return null
            val ayah = parameter("ayah")?.toIntOrNull()?.takeIf { it > 0 } ?: 0
            MihrabTarget.Surah(number, ayah)
        }
        authority == "search" -> MihrabTarget.Search(
            java.net.URLDecoder.decode(parameter("q") ?: "", "UTF-8"),
        )
        authority == "book" -> {
            val slug = path.trim('/').substringBefore('/')
            if (slug.isEmpty()) null else MihrabTarget.Book(slug)
        }
        authority in places -> MihrabTarget.Place(authority)
        else -> null
    }
}
