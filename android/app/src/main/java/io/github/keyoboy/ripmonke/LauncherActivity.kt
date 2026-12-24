package io.github.keyoboy.ripmonke

import android.net.Uri
import android.os.Bundle
import android.util.Log
import horizon.core.android.driver.coroutines.HorizonServiceConnection
import horizon.platform.users.Users
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

private const val TAG = "Ripmonke"
private const val WAIT = 12000L // the game starts without a Meta name when the login takes longer

/** Logs in with Meta, then opens the game in the headset's browser engine. The login goes in the part of the address that is never sent to a web server. */
class LauncherActivity : com.meta.androidbrowserhelper.trusted.LauncherActivity() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var login = ""

    override fun shouldLaunchImmediately() = false

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        if (isFinishing) return
        scope.launch {
            login = withTimeoutOrNull(WAIT) { withContext(Dispatchers.IO) { logIn() } } ?: "&why=slow"
            launchTwa()
        }
    }

    override fun onDestroy() { scope.cancel(); super.onDestroy() }

    /** Always the game itself: links from elsewhere can't change where the app goes. */
    override fun getLaunchingUrl(): Uri = Uri.parse(getString(R.string.launchUrl) + "#app=1" + login)

    /** What to add to the address: the login, or a short reason why there is none. */
    private suspend fun logIn(): String {
        var step = "connect"
        return try {
            HorizonServiceConnection.connect(getString(R.string.metaAppId), applicationContext)
            val users = Users()
            step = "user"
            val id = users.getLoggedInUser().id
            if (id.isEmpty() || id.all { it == '0' }) return "&why=id" // no User ID in the Data Use Checkup
            step = "proof"
            val proof = users.getUserProof().nonce
            step = "key"
            val key = try { users.getAccessToken() } catch (e: CancellationException) { throw e } catch (e: Exception) { Log.w(TAG, "No access token", e); "" }
            "&meta=$id.${Uri.encode(proof)}&key=${Uri.encode(key)}"
        } catch (e: CancellationException) { throw e
        } catch (e: Throwable) {
            Log.w(TAG, "No Meta login", e)
            "&why=" + Uri.encode("$step ${e.javaClass.simpleName} ${e.message ?: ""}".take(70))
        }
    }
}
