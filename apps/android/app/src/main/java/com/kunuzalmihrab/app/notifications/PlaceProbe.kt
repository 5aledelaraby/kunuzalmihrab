package com.kunuzalmihrab.app.notifications

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Bundle
import android.os.Looper
import androidx.core.content.ContextCompat
import kotlin.coroutines.resume
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Where the phone is, for the prayer times. The last known fix is enough: the times are for a town,
 * not for a doorway, and asking for a fresh GPS fix to draw a reminder would cost battery for nothing.
 */
object PlaceProbe {

    /**
     * A fix, from the last one the phone knows or from a fresh request when it has none. A phone that
     * has never had its location asked for has no last-known location, which is exactly the case on a
     * fresh install, so waiting for one real answer is what makes the first reminder possible.
     *
     * The request listens on every enabled provider at once instead of picking one. Picking the
     * network provider first, as this used to, meant a phone whose network provider is enabled but
     * has never delivered a fix waited out the whole timeout while the GPS already had an answer.
     * Whichever provider answers first wins and the others are removed.
     */
    suspend fun fix(context: Context, timeoutMs: Long = 12_000): Pair<Double, Double>? {
        lastKnown(context)?.let { return it }
        if (!hasPermission(context)) return null
        val manager = context.getSystemService(LocationManager::class.java) ?: return null
        val providers = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)
            .filter { provider -> runCatching { manager.isProviderEnabled(provider) }.getOrDefault(false) }
        if (providers.isEmpty()) return null
        return withTimeoutOrNull(timeoutMs) {
            suspendCancellableCoroutine<Pair<Double, Double>?> { continuation ->
                val listeners = mutableListOf<LocationListener>()
                fun stopAll() {
                    listeners.forEach { listener -> runCatching { manager.removeUpdates(listener) } }
                    listeners.clear()
                }
                providers.forEach { provider ->
                    val listener = object : LocationListener {
                        override fun onLocationChanged(location: Location) {
                            stopAll()
                            if (continuation.isActive) {
                                continuation.resume(location.latitude to location.longitude) {}
                            }
                        }
                        override fun onProviderEnabled(provider: String) {}
                        override fun onProviderDisabled(provider: String) {}
                        @Deprecated("Required by the platform interface on older versions")
                        override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
                    }
                    listeners.add(listener)
                    runCatching {
                        manager.requestLocationUpdates(provider, 0L, 0f, listener, Looper.getMainLooper())
                    }
                }
                continuation.invokeOnCancellation { stopAll() }
            }
        }
    }

    fun lastKnown(context: Context): Pair<Double, Double>? {
        val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
        if (!granted) return null
        val manager = context.getSystemService(LocationManager::class.java) ?: return null
        val providers = listOf(LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER, LocationManager.PASSIVE_PROVIDER)
        for (provider in providers) {
            val location = runCatching { manager.getLastKnownLocation(provider) }.getOrNull() ?: continue
            return location.latitude to location.longitude
        }
        return null
    }

    fun hasPermission(context: Context): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
}
