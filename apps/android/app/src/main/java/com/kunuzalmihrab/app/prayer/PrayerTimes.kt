package com.kunuzalmihrab.app.prayer

import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.asin
import kotlin.math.atan
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.tan
import kotlin.math.truncate

/**
 * Prayer times on the device, with no network and no server.
 *
 * This is a port of the astronomical method in the `adhan` library (MIT, batoulapps/adhan-js), which
 * is the same library the site's prayer page uses, so the app and the site agree to the minute. The
 * comments name the equations' source, Astronomical Algorithms by Jean Meeus, exactly as adhan does.
 *
 * Everything here is UTC instants: the caller renders them in the device's own time zone.
 */
enum class PrayerMethod { Egyptian, UmmAlQura, Dubai, Kuwait, Qatar, Singapore, MuslimWorldLeague }

data class PrayerTimes(
    val fajr: Long,
    val sunrise: Long,
    val dhuhr: Long,
    val asr: Long,
    val maghrib: Long,
    val isha: Long,
)

object PrayerCalculator {

    /** The times at a place for the day that `year-month-day` names, in UTC. */
    fun times(
        latitude: Double,
        longitude: Double,
        year: Int,
        month: Int,
        day: Int,
        method: PrayerMethod,
        asrShadowLength: Int = 1,
    ): PrayerTimes {
        val parameters = parametersOf(method)
        val solar = SolarTime(year, month, day, latitude, longitude)
        val dhuhr = components(solar.transit, year, month, day)
        val sunrise = components(solar.sunrise, year, month, day)
        val sunset = components(solar.sunset, year, month, day)
        val asr = components(solar.afternoon(asrShadowLength), year, month, day)

        val (tomorrowYear, tomorrowMonth, tomorrowDay) = nextDay(year, month, day)
        val tomorrowSolar = SolarTime(tomorrowYear, tomorrowMonth, tomorrowDay, latitude, longitude)
        val tomorrowSunrise = components(tomorrowSolar.sunrise, tomorrowYear, tomorrowMonth, tomorrowDay)
        val nightSeconds = (tomorrowSunrise - sunset) / 1000.0

        var fajr = components(solar.hourAngle(-parameters.fajrAngle, afterTransit = false), year, month, day)
        // Above high latitudes the sun may never reach the twilight angle. The safe value is a
        // portion of the night, which is what the high latitude rule exists for.
        val safeFajr = sunrise - (0.5 * nightSeconds * 1000).toLong()
        // The calculated twilight can be earlier than half the night at high latitudes; the rule
        // takes the later of the two, never an earlier one.
        if (fajr < safeFajr) fajr = safeFajr

        var isha = if (parameters.ishaIntervalMinutes > 0) {
            sunset + parameters.ishaIntervalMinutes * 60_000L
        } else {
            components(solar.hourAngle(-parameters.ishaAngle, afterTransit = true), year, month, day)
        }
        val safeIsha = sunset + (0.5 * nightSeconds * 1000).toLong()
        if (isha > safeIsha) isha = safeIsha

        return PrayerTimes(
            fajr = roundToMinute(fajr + parameters.adjustFajr * 60_000L, parameters.roundUp),
            sunrise = roundToMinute(sunrise + parameters.adjustSunrise * 60_000L, parameters.roundUp),
            dhuhr = roundToMinute(dhuhr + parameters.adjustDhuhr * 60_000L, parameters.roundUp),
            asr = roundToMinute(asr + parameters.adjustAsr * 60_000L, parameters.roundUp),
            maghrib = roundToMinute(sunset + parameters.adjustMaghrib * 60_000L, parameters.roundUp),
            isha = roundToMinute(isha + parameters.adjustIsha * 60_000L, parameters.roundUp),
        )
    }

    // ---- method parameters, exactly as adhan defines them ----

    private data class Parameters(
        val fajrAngle: Double,
        val ishaAngle: Double,
        val ishaIntervalMinutes: Int = 0,
        val adjustFajr: Int = 0,
        val adjustSunrise: Int = 0,
        val adjustDhuhr: Int = 0,
        val adjustAsr: Int = 0,
        val adjustMaghrib: Int = 0,
        val adjustIsha: Int = 0,
        val roundUp: Boolean = false,
    )

    private fun parametersOf(method: PrayerMethod): Parameters = when (method) {
        PrayerMethod.Egyptian -> Parameters(19.5, 17.5, adjustDhuhr = 1)
        PrayerMethod.UmmAlQura -> Parameters(18.5, 0.0, ishaIntervalMinutes = 90)
        PrayerMethod.Dubai -> Parameters(
            18.2, 18.2,
            adjustSunrise = -3, adjustDhuhr = 3, adjustAsr = 3, adjustMaghrib = 3,
        )
        PrayerMethod.Kuwait -> Parameters(18.0, 17.5)
        PrayerMethod.Qatar -> Parameters(18.0, 0.0, ishaIntervalMinutes = 90)
        PrayerMethod.Singapore -> Parameters(20.0, 18.0, adjustDhuhr = 1, roundUp = true)
        PrayerMethod.MuslimWorldLeague -> Parameters(18.0, 17.0, adjustDhuhr = 1)
    }

    // ---- time handling ----

    private fun roundToMinute(millis: Long, roundUp: Boolean): Long {
        val seconds = (millis % 60_000L) / 1000.0
        val offset = when {
            roundUp -> 60.0 - seconds
            seconds >= 30 -> 60.0 - seconds
            else -> -seconds
        }
        return millis + (offset * 1000).roundToInt()
    }

    private fun components(hours: Double, year: Int, month: Int, day: Int): Long {
        if (hours.isNaN() || hours.isInfinite()) return Long.MIN_VALUE
        val h = floor(hours)
        val m = floor((hours - h) * 60)
        val s = floor((hours - (h + m / 60.0)) * 3600)
        return utcMillis(year, month, day, h.toInt(), m.toInt(), s.toInt())
    }

    /** Days and months are 1-based here, as a calendar thinks of them. */
    private fun utcMillis(year: Int, month: Int, day: Int, hour: Int, minute: Int, second: Int): Long {
        val calendar = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("UTC"))
        calendar.clear()
        calendar.set(year, month - 1, day, hour, minute, second)
        return calendar.timeInMillis
    }

    private fun nextDay(year: Int, month: Int, day: Int): Triple<Int, Int, Int> {
        val calendar = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("UTC"))
        calendar.clear()
        calendar.set(year, month - 1, day)
        calendar.add(java.util.Calendar.DAY_OF_MONTH, 1)
        return Triple(
            calendar.get(java.util.Calendar.YEAR),
            calendar.get(java.util.Calendar.MONTH) + 1,
            calendar.get(java.util.Calendar.DAY_OF_MONTH),
        )
    }

    // ---- the astronomy, from Astronomical Algorithms via adhan ----

    private class SolarTime(year: Int, month: Int, day: Int, val latitude: Double, val longitude: Double) {
        private val solar: SolarCoordinates
        private val prevSolar: SolarCoordinates
        private val nextSolar: SolarCoordinates
        private val approxTransit: Double
        val transit: Double
        val sunrise: Double
        val sunset: Double

        init {
            val julianDay = julianDay(year, month, day)
            solar = SolarCoordinates(julianDay)
            prevSolar = SolarCoordinates(julianDay - 1)
            nextSolar = SolarCoordinates(julianDay + 1)
            approxTransit = approximateTransit(longitude, solar.apparentSiderealTime, solar.rightAscension)
            transit = correctedTransit(
                approxTransit, longitude, solar.apparentSiderealTime, solar.rightAscension,
                prevSolar.rightAscension, nextSolar.rightAscension,
            )
            val solarAltitude = -50.0 / 60.0
            sunrise = correctedHourAngle(
                approxTransit, solarAltitude, false, solar.apparentSiderealTime, solar.rightAscension,
                prevSolar.rightAscension, nextSolar.rightAscension, solar.declination,
                prevSolar.declination, nextSolar.declination, latitude, longitude,
            )
            sunset = correctedHourAngle(
                approxTransit, solarAltitude, true, solar.apparentSiderealTime, solar.rightAscension,
                prevSolar.rightAscension, nextSolar.rightAscension, solar.declination,
                prevSolar.declination, nextSolar.declination, latitude, longitude,
            )
        }

        fun hourAngle(angle: Double, afterTransit: Boolean): Double = correctedHourAngle(
            approxTransit, angle, afterTransit, solar.apparentSiderealTime, solar.rightAscension,
            prevSolar.rightAscension, nextSolar.rightAscension, solar.declination,
            prevSolar.declination, nextSolar.declination, latitude, longitude,
        )

        /** Asr: the shadow of an object is [shadowLength] times its own height. */
        fun afternoon(shadowLength: Int): Double {
            val tangent = abs(latitude - solar.declination)
            val inverse = shadowLength + tan(degreesToRadians(tangent))
            val angle = radiansToDegrees(atan(1.0 / inverse))
            return hourAngle(angle, afterTransit = true)
        }
    }

    private class SolarCoordinates(julianDay: Double) {
        val declination: Double
        val rightAscension: Double
        val apparentSiderealTime: Double

        init {
            val t = julianCentury(julianDay)
            val l0 = meanSolarLongitude(t)
            val lp = meanLunarLongitude(t)
            val omega = ascendingLunarNodeLongitude(t)
            val lambda = degreesToRadians(apparentSolarLongitude(t, l0))
            val theta0 = meanSiderealTime(t)
            val dPsi = nutationInLongitude(t, l0, lp, omega)
            val dEpsilon = nutationInObliquity(t, l0, lp, omega)
            val epsilon0 = meanObliquityOfTheEcliptic(t)
            val epsilonApparent = degreesToRadians(apparentObliquityOfTheEcliptic(t, epsilon0))
            declination = radiansToDegrees(asin(sin(epsilonApparent) * sin(lambda)))
            rightAscension = unwindAngle(radiansToDegrees(atan2(cos(epsilonApparent) * sin(lambda), cos(lambda))))
            apparentSiderealTime = theta0 + dPsi * 3600 * cos(degreesToRadians(epsilon0 + dEpsilon)) / 3600
        }
    }

    private fun degreesToRadians(degrees: Double) = degrees * Math.PI / 180.0
    private fun radiansToDegrees(radians: Double) = radians * 180.0 / Math.PI
    private fun normalizeToScale(num: Double, max: Double) = num - max * floor(num / max)
    private fun unwindAngle(angle: Double) = normalizeToScale(angle, 360.0)
    private fun quadrantShiftAngle(angle: Double): Double =
        if (angle >= -180 && angle <= 180) angle else angle - 360 * Math.round(angle / 360)

    private fun julianDay(year: Int, month: Int, day: Int, hours: Double = 0.0): Double {
        val y = truncate((if (month > 2) year else year - 1).toDouble())
        val m = truncate((if (month > 2) month else month + 12).toDouble())
        val d = day + hours / 24
        val a = truncate(y / 100)
        val b = truncate(2 - a + truncate(a / 4))
        val i0 = truncate(365.25 * (y + 4716))
        val i1 = truncate(30.6001 * (m + 1))
        return i0 + i1 + d + b - 1524.5
    }

    private fun julianCentury(julianDay: Double) = (julianDay - 2451545.0) / 36525

    private fun meanSolarLongitude(t: Double): Double =
        unwindAngle(280.4664567 + 36000.76983 * t + 0.0003032 * t * t)

    private fun meanLunarLongitude(t: Double): Double = unwindAngle(218.3165 + 481267.8813 * t)

    private fun ascendingLunarNodeLongitude(t: Double): Double =
        unwindAngle(125.04452 - 1934.136261 * t + 0.0020708 * t * t + t * t * t / 450000)

    private fun meanSolarAnomaly(t: Double): Double =
        unwindAngle(357.52911 + 35999.05029 * t - 0.0001537 * t * t)

    private fun solarEquationOfTheCenter(t: Double, meanAnomaly: Double): Double {
        val m = degreesToRadians(meanAnomaly)
        val term1 = (1.914602 - 0.004817 * t - 0.000014 * t * t) * sin(m)
        val term2 = (0.019993 - 0.000101 * t) * sin(2 * m)
        val term3 = 0.000289 * sin(3 * m)
        return term1 + term2 + term3
    }

    private fun apparentSolarLongitude(t: Double, meanLongitude: Double): Double {
        val longitude = meanLongitude + solarEquationOfTheCenter(t, meanSolarAnomaly(t))
        val omega = 125.04 - 1934.136 * t
        return unwindAngle(longitude - 0.00569 - 0.00478 * sin(degreesToRadians(omega)))
    }

    private fun meanObliquityOfTheEcliptic(t: Double): Double =
        23.439291 - 0.013004167 * t - 0.0000001639 * t * t + 0.0000005036 * t * t * t

    private fun apparentObliquityOfTheEcliptic(t: Double, epsilon0: Double): Double =
        epsilon0 + 0.00256 * cos(degreesToRadians(125.04 - 1934.136 * t))

    private fun meanSiderealTime(t: Double): Double =
        unwindAngle(280.46061837 + 360.98564736629 * (t * 36525) + 0.000387933 * t * t - t * t * t / 38710000)

    private fun nutationInLongitude(t: Double, l0: Double, lp: Double, omega: Double): Double {
        val term1 = -17.2 / 3600 * sin(degreesToRadians(omega))
        val term2 = 1.32 / 3600 * sin(2 * degreesToRadians(l0))
        val term3 = 0.23 / 3600 * sin(2 * degreesToRadians(lp))
        val term4 = 0.21 / 3600 * sin(2 * degreesToRadians(omega))
        return term1 - term2 - term3 + term4
    }

    private fun nutationInObliquity(t: Double, l0: Double, lp: Double, omega: Double): Double {
        val term1 = 9.2 / 3600 * cos(degreesToRadians(omega))
        val term2 = 0.57 / 3600 * cos(2 * degreesToRadians(l0))
        val term3 = 0.1 / 3600 * cos(2 * degreesToRadians(lp))
        val term4 = 0.09 / 3600 * cos(2 * degreesToRadians(omega))
        return term1 + term2 + term3 - term4
    }

    private fun altitudeOfCelestialBody(latitude: Double, declination: Double, localHourAngle: Double): Double {
        val term1 = sin(degreesToRadians(latitude)) * sin(degreesToRadians(declination))
        val term2 = cos(degreesToRadians(latitude)) * cos(degreesToRadians(declination)) *
            cos(degreesToRadians(localHourAngle))
        return radiansToDegrees(asin(term1 + term2))
    }

    private fun approximateTransit(longitude: Double, siderealTime: Double, rightAscension: Double): Double {
        val lw = -longitude
        val m0 = normalizeToScale((rightAscension + lw - siderealTime) / 360, 1.0)
        val expectedTransit = normalizeToScale((12.0 - longitude / 15.0) / 24.0, 1.0)
        return when {
            m0 - expectedTransit > 0.5 -> m0 - 1.0
            expectedTransit - m0 > 0.5 -> m0 + 1.0
            else -> m0
        }
    }

    private fun correctedTransit(
        approximateTransit: Double, longitude: Double, siderealTime: Double, rightAscension: Double,
        previousRightAscension: Double, nextRightAscension: Double,
    ): Double {
        val theta = unwindAngle(siderealTime + 360.985647 * approximateTransit)
        val a = unwindAngle(interpolateAngles(rightAscension, previousRightAscension, nextRightAscension, approximateTransit))
        val h = quadrantShiftAngle(theta - (-longitude) - a)
        val dm = h / -360
        return (approximateTransit + dm) * 24
    }

    private fun correctedHourAngle(
        approximateTransit: Double, angle: Double, afterTransit: Boolean, siderealTime: Double,
        rightAscension: Double, previousRightAscension: Double, nextRightAscension: Double,
        declination: Double, previousDeclination: Double, nextDeclination: Double,
        latitude: Double, longitude: Double,
    ): Double {
        val lw = -longitude
        val term1 = sin(degreesToRadians(angle)) - sin(degreesToRadians(latitude)) * sin(degreesToRadians(declination))
        val term2 = cos(degreesToRadians(latitude)) * cos(degreesToRadians(declination))
        val h0 = radiansToDegrees(acos(term1 / term2))
        val m = if (afterTransit) approximateTransit + h0 / 360 else approximateTransit - h0 / 360
        val theta = unwindAngle(siderealTime + 360.985647 * m)
        val a = unwindAngle(interpolateAngles(rightAscension, previousRightAscension, nextRightAscension, m))
        val delta = interpolate(declination, previousDeclination, nextDeclination, m)
        val h = theta - lw - a
        val altitude = altitudeOfCelestialBody(latitude, delta, h)
        val term3 = altitude - angle
        val term4 = 360 * cos(degreesToRadians(delta)) * cos(degreesToRadians(latitude)) * sin(degreesToRadians(h))
        val dm = term3 / term4
        return (m + dm) * 24
    }

    private fun interpolate(y2: Double, y1: Double, y3: Double, n: Double): Double {
        val a = y2 - y1
        val b = y3 - y2
        val c = b - a
        return y2 + n / 2 * (a + b + n * c)
    }

    private fun interpolateAngles(y2: Double, y1: Double, y3: Double, n: Double): Double {
        val a = unwindAngle(y2 - y1)
        val b = unwindAngle(y3 - y2)
        val c = b - a
        return y2 + n / 2 * (a + b + n * c)
    }
}
