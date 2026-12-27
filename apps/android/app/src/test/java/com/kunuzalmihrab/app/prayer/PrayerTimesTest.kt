package com.kunuzalmihrab.app.prayer

import java.io.File
import kotlin.math.abs
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Checks the on-device calculation against the adhan library the site's prayer page uses.
 *
 * The fixture was produced by running adhan itself for ten cities, twice a month through a whole
 * year, and recording the UTC instant of each prayer. A disagreement of more than a minute would
 * mean someone praying to a time this app invented, so the tolerance is one minute and nothing
 * looser.
 */
class PrayerTimesTest {

    @Test
    fun agreesWithTheReferenceWithinAMinute() {
        val fixture = File("src/test/resources/prayer-matrix.json")
        assertTrue("the reference fixture is missing", fixture.exists())
        val rows = JSONArray(fixture.readText())
        var checked = 0
        val failures = StringBuilder()
        for (index in 0 until rows.length()) {
            val row = rows.getJSONObject(index)
            val method = PrayerMethod.valueOf(row.getString("method"))
            val date = row.getString("iso").split("-").map { it.toInt() }
            val times = PrayerCalculator.times(
                latitude = row.getDouble("lat"),
                longitude = row.getDouble("lon"),
                year = date[0], month = date[1], day = date[2],
                method = method,
            )
            val expected = mapOf(
                "fajr" to times.fajr, "sunrise" to times.sunrise, "dhuhr" to times.dhuhr,
                "asr" to times.asr, "maghrib" to times.maghrib, "isha" to times.isha,
            )
            for ((name, actual) in expected) {
                val want = java.time.Instant.parse(row.getString(name)).toEpochMilli()
                val drift = abs(actual - want)
                checked += 1
                if (drift > 60_000) {
                    failures.append("${row.getString("city")} ${row.getString("iso")} $name: ")
                        .append("got ${(actual - want) / 1000}s off\n")
                }
            }
        }
        assertTrue("checked $checked times", checked > 100)
        assertTrue("prayer times disagree with the reference:\n$failures", failures.isEmpty())
    }
}
