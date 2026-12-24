package io.github.keyoboy.ripmonke

import android.content.Context
import android.net.Uri
import android.os.Bundle
import android.util.Log
import horizon.core.android.driver.coroutines.HorizonServiceConnection
import horizon.platform.users.Users
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONObject

private const val TAG = "Ripmonke"
private const val WAIT = 6000L // the game starts without a Meta name when the login takes longer

/** Logs in with Meta, then opens the game in the headset's browser engine. The login goes in the part of the address that is never sent to a web server. */
class LauncherActivity : com.meta.androidbrowserhelper.trusted.LauncherActivity() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var login = ""

    override fun shouldLaunchImmediately() = false

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        if (isFinishing) return
        scope.launch {
            login = withTimeoutOrNull(WAIT) { withContext(Dispatchers.IO) { logIn() } } ?: ""
            launchTwa()
        }
    }

    override fun onDestroy() { scope.cancel(); super.onDestroy() }

    /** Always the game itself: links from elsewhere can't change where the app goes. */
    override fun getLaunchingUrl(): Uri = Uri.parse(getString(R.string.launchUrl) + "#app=1" + login)

    private suspend fun logIn(): String = try {
        val app = appId()
        if (app.isEmpty()) "" else {
            HorizonServiceConnection.connect(app, applicationContext)
            val users = Users()
            val id = users.getLoggedInUser().id
            val proof = users.getUserProof().nonce
            val key = try { users.getAccessToken() } catch (e: kotlinx.coroutines.CancellationException) { throw e } catch (e: Exception) { "" }
            "&meta=$id.${Uri.encode(proof)}&key=${Uri.encode(key)}"
        }
    } catch (e: kotlinx.coroutines.CancellationException) { throw e
    } catch (e: Throwable) { Log.w(TAG, "No Meta login", e); "" }

    /** The Meta app id comes from the Ripmonke server, so this app doesn't need a new build when the server changes. */
    private fun appId(): String {
        val memory = getSharedPreferences("app", Context.MODE_PRIVATE)
        try {
            val server = Regex("SERVER *= *'([^']*)'").find(read(getString(R.string.launchUrl) + "js/config.js"))?.groupValues?.get(1)?.trimEnd('/') ?: ""
            if (!server.startsWith("https://")) return ""
            val id = JSONObject(read("$server/api/config")).optString("app")
            if (id.all { it.isDigit() }) { memory.edit().putString("id", id).apply(); return id }
        } catch (e: Exception) { Log.w(TAG, "No settings from the server", e) }
        return memory.getString("id", "") ?: ""
    }

    private fun read(url: String): String {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 2000; c.readTimeout = 2000; c.useCaches = false
        try { return c.inputStream.bufferedReader().readText() } finally { c.disconnect() }
    }
}
