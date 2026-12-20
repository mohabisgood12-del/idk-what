package com.heritagear.app.data

import com.heritagear.app.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.net.HttpURLConnection
import java.net.URL

data class AccountUser(
    val id: String,
    val email: String,
    val displayName: String,
    val role: String = "USER",
    val avatarUrl: String? = null
)

data class AuthSession(
    val token: String,
    val user: AccountUser
)

/** Snapshot of synced progress as returned by GET /api/v1/me/app-state. */
data class RemoteAppState(
    val visitedSlugs: Set<String>,
    val completedSteps: Set<String>,
    val quizScores: Map<String, Int>,
    val savedNewsIds: Set<String>,
    val submissions: List<CommunitySubmission>
)

data class MergedProgress(
    val visitedSlugs: Set<String>,
    val completedSteps: Set<String>,
    val quizScores: Map<String, Int>,
    val savedNewsIds: Set<String>,
    val submissions: List<CommunitySubmission>
)

class ApiException(val status: Int, message: String) : Exception(message)

/**
 * Minimal dependency-free client for the HeritageAR account API (Google Sign-In token exchange and
 * per-account progress sync). The Google ID token itself is obtained by Credential Manager in the UI
 * layer and only the opaque HeritageAR session token is persisted on the device.
 */
object AccountApi {
    private const val CONNECT_TIMEOUT_MS = 15_000
    private const val READ_TIMEOUT_MS = 20_000

    private val baseUrl: String
        get() = BuildConfig.API_BASE_URL.trim().trimEnd('/') + "/api/v1"

    private fun request(method: String, path: String, token: String?, body: JSONObject?): JSONObject {
        val conn = (URL(baseUrl + path).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = CONNECT_TIMEOUT_MS
            readTimeout = READ_TIMEOUT_MS
            setRequestProperty("Accept", "application/json")
            if (token != null) setRequestProperty("Authorization", "Bearer $token")
            if (body != null) {
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
            }
        }
        try {
            if (body != null) {
                conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
            val json = runCatching { if (text.isBlank()) JSONObject() else JSONObject(text) }.getOrDefault(JSONObject())
            if (code !in 200..299) {
                val error = json.optJSONObject("error")
                val message = error?.optString("message")?.takeIf { it.isNotBlank() }
                    ?: error?.optString("code")?.takeIf { it.isNotBlank() }
                    ?: "Request failed ($code)"
                throw ApiException(code, message)
            }
            return json
        } finally {
            conn.disconnect()
        }
    }

    private fun optNullableString(o: JSONObject, key: String): String? =
        if (!o.has(key) || o.isNull(key)) null else o.optString(key).takeIf { it.isNotBlank() }

    private fun parseSession(json: JSONObject): AuthSession {
        val userObj = json.optJSONObject("user") ?: throw ApiException(500, "Malformed sign-in response")
        val user = AccountUser(
            id = userObj.optString("id"),
            email = userObj.optString("email"),
            displayName = userObj.optString("displayName").ifBlank { userObj.optString("email") },
            role = userObj.optString("role").ifBlank { "USER" },
            avatarUrl = optNullableString(userObj, "avatarUrl")
        )
        val token = json.optString("token")
        if (token.isBlank()) throw ApiException(500, "Sign-in response did not include a session token")
        return AuthSession(token = token, user = user)
    }

    private fun parseStringSet(arr: JSONArray?): Set<String> {
        if (arr == null) return emptySet()
        val out = LinkedHashSet<String>()
        for (i in 0 until arr.length()) {
            val v = arr.optString(i)
            if (v.isNotBlank()) out.add(v)
        }
        return out
    }

    private fun parseState(obj: JSONObject): RemoteAppState {
        val scores = LinkedHashMap<String, Int>()
        obj.optJSONObject("quizScores")?.let { s ->
            for (key in s.keys()) scores[key] = s.optInt(key, 0)
        }
        val subs = ArrayList<CommunitySubmission>()
        obj.optJSONArray("submissions")?.let { arr ->
            for (i in 0 until arr.length()) {
                val o = arr.optJSONObject(i) ?: continue
                subs.add(
                    CommunitySubmission(
                        id = o.optString("id"),
                        type = o.optString("type"),
                        title = o.optString("title"),
                        description = o.optString("description"),
                        sourceUrl = o.optString("sourceUrl"),
                        createdAt = o.optLong("createdAt")
                    )
                )
            }
        }
        return RemoteAppState(
            visitedSlugs = parseStringSet(obj.optJSONArray("visitedSlugs")),
            completedSteps = parseStringSet(obj.optJSONArray("completedSteps")),
            quizScores = scores,
            savedNewsIds = parseStringSet(obj.optJSONArray("savedNewsIds")),
            submissions = subs
        )
    }

    private fun stateToJson(state: MergedProgress): JSONObject {
        val scores = JSONObject()
        state.quizScores.forEach { (k, v) -> scores.put(k, v) }
        val subs = JSONArray()
        state.submissions.take(50).forEach { s ->
            subs.put(
                JSONObject()
                    .put("id", s.id)
                    .put("type", s.type)
                    .put("title", s.title)
                    .put("description", s.description)
                    .put("sourceUrl", s.sourceUrl)
                    .put("createdAt", s.createdAt)
            )
        }
        return JSONObject()
            .put("visitedSlugs", JSONArray(state.visitedSlugs.toList()))
            .put("completedSteps", JSONArray(state.completedSteps.toList()))
            .put("quizScores", scores)
            .put("savedNewsIds", JSONArray(state.savedNewsIds.toList()))
            .put("submissions", subs)
    }

    /** Exchange a Google ID token for a HeritageAR session (creates/links the account server-side). */
    suspend fun googleSignIn(idToken: String): AuthSession = withContext(Dispatchers.IO) {
        parseSession(request("POST", "/auth/google", null, JSONObject().put("idToken", idToken)))
    }

    /** Fetch the progress saved for the signed-in account. Returns null when nothing was saved yet. */
    suspend fun loadAppState(token: String): RemoteAppState? = withContext(Dispatchers.IO) {
        val json = request("GET", "/me/app-state", token, null)
        val state = json.optJSONObject("state") ?: return@withContext null
        parseState(state)
    }

    /** Replace the stored progress snapshot for the signed-in account. */
    suspend fun saveAppState(token: String, state: MergedProgress) = withContext(Dispatchers.IO) {
        request("PUT", "/me/app-state", token, stateToJson(state))
        Unit
    }
}
