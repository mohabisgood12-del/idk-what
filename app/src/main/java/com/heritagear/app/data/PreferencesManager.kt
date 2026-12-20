package com.heritagear.app.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import org.json.JSONArray
import org.json.JSONObject

private val Context.heritageStore: DataStore<Preferences> by preferencesDataStore(name = "heritagear_prefs")

data class UserProgressState(
    val language: AppLanguage = AppLanguage.TR,
    val completedSteps: Set<String> = emptySet(), // format "questId:stepIdx"
    val quizScores: Map<String, Int> = emptyMap(), // quizId -> best score
    val savedNewsIds: Set<String> = emptySet(),
    val visitedSlugs: Set<String> = emptySet(),
    val submissions: List<CommunitySubmission> = emptyList()
)

class PreferencesManager(private val context: Context) {
    private val keyLang = stringPreferencesKey("language")
    private val keyQuestSteps = stringSetPreferencesKey("completed_quest_steps")
    private val keyQuizScores = stringPreferencesKey("quiz_scores_json")
    private val keySavedNews = stringSetPreferencesKey("saved_news_ids")
    private val keyVisited = stringSetPreferencesKey("visited_monuments")
    private val keySubmissions = stringPreferencesKey("community_submissions_json")
    private val keyAuthToken = stringPreferencesKey("auth_session_token")
    private val keyAuthUser = stringPreferencesKey("auth_user_json")

    /** Signed-in HeritageAR account (Google Sign-In), or null when browsing as a guest. */
    val sessionFlow: Flow<AuthSession?> = context.heritageStore.data.map { prefs ->
        val token = prefs[keyAuthToken]?.takeIf { it.isNotBlank() } ?: return@map null
        val raw = prefs[keyAuthUser] ?: return@map null
        runCatching {
            val o = JSONObject(raw)
            AuthSession(
                token = token,
                user = AccountUser(
                    id = o.optString("id"),
                    email = o.optString("email"),
                    displayName = o.optString("displayName"),
                    role = o.optString("role").ifBlank { "USER" },
                    avatarUrl = if (o.isNull("avatarUrl")) null else o.optString("avatarUrl").takeIf { it.isNotBlank() }
                )
            )
        }.getOrNull()
    }

    val progressFlow: Flow<UserProgressState> = context.heritageStore.data.map { prefs ->
        val lang = AppLanguage.fromCode(prefs[keyLang] ?: "tr")
        val scoresJson = prefs[keyQuizScores] ?: "{}"
        val scores = buildMap<String, Int> {
            runCatching {
                val obj = JSONObject(scoresJson)
                obj.keys().forEach { k -> put(k, obj.optInt(k, 0)) }
            }
        }
        val subsJson = prefs[keySubmissions] ?: "[]"
        val subs = buildList {
            runCatching {
                val arr = JSONArray(subsJson)
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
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
        }
        UserProgressState(
            language = lang,
            completedSteps = prefs[keyQuestSteps] ?: emptySet(),
            quizScores = scores,
            savedNewsIds = prefs[keySavedNews] ?: emptySet(),
            visitedSlugs = prefs[keyVisited] ?: emptySet(),
            submissions = subs
        )
    }

    suspend fun setLanguage(lang: AppLanguage) {
        context.heritageStore.edit { it[keyLang] = lang.code }
    }

    suspend fun toggleQuestStep(questId: String, stepIndex: Int) {
        val token = "$questId:$stepIndex"
        context.heritageStore.edit { prefs ->
            val current = prefs[keyQuestSteps]?.toMutableSet() ?: mutableSetOf()
            if (current.contains(token)) current.remove(token) else current.add(token)
            prefs[keyQuestSteps] = current
        }
    }

    suspend fun recordQuizScore(quizId: String, score: Int) {
        context.heritageStore.edit { prefs ->
            val obj = runCatching { JSONObject(prefs[keyQuizScores] ?: "{}") }.getOrDefault(JSONObject())
            val best = maxOf(obj.optInt(quizId, 0), score)
            obj.put(quizId, best)
            prefs[keyQuizScores] = obj.toString()
        }
    }

    suspend fun toggleSavedNews(newsId: String) {
        context.heritageStore.edit { prefs ->
            val current = prefs[keySavedNews]?.toMutableSet() ?: mutableSetOf()
            if (current.contains(newsId)) current.remove(newsId) else current.add(newsId)
            prefs[keySavedNews] = current
        }
    }

    suspend fun markVisited(slug: String) {
        context.heritageStore.edit { prefs ->
            val current = prefs[keyVisited]?.toMutableSet() ?: mutableSetOf()
            current.add(slug)
            prefs[keyVisited] = current
        }
    }

    suspend fun addSubmission(sub: CommunitySubmission) {
        context.heritageStore.edit { prefs ->
            val arr = runCatching { JSONArray(prefs[keySubmissions] ?: "[]") }.getOrDefault(JSONArray())
            val o = JSONObject().apply {
                put("id", sub.id)
                put("type", sub.type)
                put("title", sub.title)
                put("description", sub.description)
                put("sourceUrl", sub.sourceUrl)
                put("createdAt", sub.createdAt)
            }
            val updated = JSONArray().apply { put(o) }
            for (i in 0 until minOf(arr.length(), 49)) {
                updated.put(arr.getJSONObject(i))
            }
            prefs[keySubmissions] = updated.toString()
        }
    }

    private fun submissionsToJson(subs: List<CommunitySubmission>): String {
        val arr = JSONArray()
        subs.take(50).forEach { s ->
            arr.put(
                JSONObject().apply {
                    put("id", s.id)
                    put("type", s.type)
                    put("title", s.title)
                    put("description", s.description)
                    put("sourceUrl", s.sourceUrl)
                    put("createdAt", s.createdAt)
                }
            )
        }
        return arr.toString()
    }

    suspend fun saveSession(session: AuthSession) {
        context.heritageStore.edit { prefs ->
            prefs[keyAuthToken] = session.token
            prefs[keyAuthUser] = JSONObject().apply {
                put("id", session.user.id)
                put("email", session.user.email)
                put("displayName", session.user.displayName)
                put("role", session.user.role)
                put("avatarUrl", session.user.avatarUrl ?: JSONObject.NULL)
            }.toString()
        }
    }

    suspend fun clearSession() {
        context.heritageStore.edit { prefs ->
            prefs.remove(keyAuthToken)
            prefs.remove(keyAuthUser)
        }
    }

    /**
     * Merge the signed-in account's remote progress with whatever is stored on this device
     * (union of visited monuments, completed steps and saved news; best quiz scores; submissions
     * by id) and persist the merged result locally. Returns the merged snapshot to push back.
     */
    suspend fun mergeRemoteState(remote: RemoteAppState): MergedProgress {
        var merged: MergedProgress? = null
        context.heritageStore.edit { prefs ->
            val visited = (prefs[keyVisited] ?: emptySet()) + remote.visitedSlugs
            val steps = (prefs[keyQuestSteps] ?: emptySet()) + remote.completedSteps
            val scores = LinkedHashMap<String, Int>()
            val curScores = runCatching { JSONObject(prefs[keyQuizScores] ?: "{}") }.getOrDefault(JSONObject())
            for (k in curScores.keys()) scores[k] = curScores.optInt(k, 0)
            remote.quizScores.forEach { (k, v) -> scores[k] = maxOf(scores[k] ?: 0, v) }
            val savedNews = (prefs[keySavedNews] ?: emptySet()) + remote.savedNewsIds

            val subs = ArrayList<CommunitySubmission>()
            val seen = HashSet<String>()
            for (s in remote.submissions) if (s.id.isNotBlank() && seen.add(s.id)) subs.add(s)
            val localSubs = runCatching { JSONArray(prefs[keySubmissions] ?: "[]") }.getOrDefault(JSONArray())
            for (i in 0 until localSubs.length()) {
                val o = localSubs.optJSONObject(i) ?: continue
                val s = CommunitySubmission(
                    id = o.optString("id"),
                    type = o.optString("type"),
                    title = o.optString("title"),
                    description = o.optString("description"),
                    sourceUrl = o.optString("sourceUrl"),
                    createdAt = o.optLong("createdAt")
                )
                if (s.id.isNotBlank() && seen.add(s.id)) subs.add(s)
            }
            val trimmed = subs.take(50)

            prefs[keyVisited] = visited
            prefs[keyQuestSteps] = steps
            prefs[keyQuizScores] = JSONObject().apply { scores.forEach { (k, v) -> put(k, v) } }.toString()
            prefs[keySavedNews] = savedNews
            prefs[keySubmissions] = submissionsToJson(trimmed)
            merged = MergedProgress(visited, steps, scores, savedNews, trimmed)
        }
        return merged ?: MergedProgress(emptySet(), emptySet(), emptyMap(), emptySet(), emptyList())
    }
}
