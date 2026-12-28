package com.kunuzalmihrab.app.ui.components

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.util.Log
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import kotlinx.coroutines.delay
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.kunuzalmihrab.app.R
import com.kunuzalmihrab.app.ui.theme.mihrabColors

private const val TAG = "mihrab.net"

/** Whether the phone has a working connection right now, as the system sees it. */
@Composable
fun rememberOnline(): Boolean {
    val context = LocalContext.current
    var online by remember { mutableStateOf(isOnline(context)) }

    fun refresh(why: String) {
        val next = isOnline(context)
        if (next != online) {
            Log.i(TAG, "online=" + next + " (" + why + ")")
            online = next
        }
    }

    DisposableEffect(context) {
        val manager = context.getSystemService(ConnectivityManager::class.java)
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) = refresh("available")

            override fun onLost(network: Network) = refresh("lost")

            override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) =
                refresh("capabilities")
        }
        runCatching { manager?.registerDefaultNetworkCallback(callback) }
        onDispose { runCatching { manager?.unregisterNetworkCallback(callback) } }
    }

    // A callback can be missed: a network that goes away while nothing is listening, or an emulator
    // that drops it without telling anyone. The strip is the only thing this feeds, so a slow tick is
    // a cheaper guarantee than a wrong answer.
    LaunchedEffect(Unit) {
        Log.i(TAG, "start online=" + online)
        while (true) {
            delay(3_000)
            refresh("tick")
        }
    }
    return online
}

private fun isOnline(context: Context): Boolean {
    val manager = context.getSystemService(ConnectivityManager::class.java) ?: return true
    val network = manager.activeNetwork ?: return false
    val capabilities = manager.getNetworkCapabilities(network) ?: return false
    return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
}

/**
 * The strip above the bottom bar when there is no connection. It says what still works, because a
 * Quran that stops reading offline would be the wrong thing to imply: only the downloads wait.
 */
@Composable
fun OfflineBar() {
    val colors = mihrabColors
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(colors.surface)
            .padding(horizontal = 16.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
    ) {
        Icon(
            imageVector = Icons.Outlined.CloudOff,
            contentDescription = null,
            tint = colors.textMuted,
            modifier = Modifier.size(16.dp),
        )
        Spacer(Modifier.width(8.dp))
        Text(
            text = stringResource(R.string.offline_bar),
            style = MaterialTheme.typography.labelMedium,
            color = colors.textMuted,
        )
    }
}
