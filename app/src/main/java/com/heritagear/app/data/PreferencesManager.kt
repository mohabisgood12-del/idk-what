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
}
