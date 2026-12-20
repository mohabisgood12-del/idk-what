@file:OptIn(kotlinx.coroutines.FlowPreview::class)

package com.heritagear.app.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.heritagear.app.data.AccountApi
import com.heritagear.app.data.ApiException
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.AuthSession
import com.heritagear.app.data.CommunitySubmission
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.data.LiveServices
import com.heritagear.app.data.LiveWeather
import com.heritagear.app.data.MergedProgress
import com.heritagear.app.data.NewsArticle
import com.heritagear.app.data.PreferencesManager
import com.heritagear.app.data.RemoteAppState
import com.heritagear.app.data.UserProgressState
import com.heritagear.app.data.WikiArticle
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.util.UUID

data class WikiModalState(
    val title: String,
    val subtitle: String,
    val fallbackSummary: String,
    val article: WikiArticle? = null,
    val loading: Boolean = true
)

class MainViewModel(application: Application) : AndroidViewModel(application) {
    val repo = HeritageRepository(application)
    private val prefs = PreferencesManager(application)

    val progress: StateFlow<UserProgressState> = prefs.progressFlow.stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = UserProgressState()
    )

    private val _wikiModal = MutableStateFlow<WikiModalState?>(null)
    val wikiModal: StateFlow<WikiModalState?> = _wikiModal.asStateFlow()

    private val _news = MutableStateFlow<List<NewsArticle>>(emptyList())
    val news: StateFlow<List<NewsArticle>> = _news.asStateFlow()

    private val _newsLoading = MutableStateFlow(false)
    val newsLoading: StateFlow<Boolean> = _newsLoading.asStateFlow()

    private val _weatherMap = MutableStateFlow<Map<String, LiveWeather>>(emptyMap())
    val weatherMap: StateFlow<Map<String, LiveWeather>> = _weatherMap.asStateFlow()

    // ===== Account (Google Sign-In) & progress sync =====
    val authSession: StateFlow<AuthSession?> = prefs.sessionFlow.stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = null
    )

    private val _authBusy = MutableStateFlow(false)
    val authBusy: StateFlow<Boolean> = _authBusy.asStateFlow()

    private val _authMessage = MutableStateFlow<String?>(null)
    val authMessage: StateFlow<String?> = _authMessage.asStateFlow()

    private val _syncing = MutableStateFlow(false)
    val syncing: StateFlow<Boolean> = _syncing.asStateFlow()

    private val _lastSyncedAt = MutableStateFlow<Long?>(null)
    val lastSyncedAt: StateFlow<Long?> = _lastSyncedAt.asStateFlow()

    private var syncedToken: String? = null

    private fun UserProgressState.toMerged(): MergedProgress = MergedProgress(
        visitedSlugs = visitedSlugs,
        completedSteps = completedSteps,
        quizScores = quizScores,
        savedNewsIds = savedNewsIds,
        submissions = submissions
    )

    /** Pull the account's saved snapshot, merge it with local progress, persist & push it back. */
    private suspend fun pullMergeAndPush(token: String, local: UserProgressState) {
        _syncing.value = true
        try {
            val remote: RemoteAppState? = AccountApi.loadAppState(token)
            val merged = if (remote != null) prefs.mergeRemoteState(remote) else local.toMerged()
            AccountApi.saveAppState(token, merged)
            _lastSyncedAt.value = System.currentTimeMillis()
        } catch (e: ApiException) {
            if (e.status == 401) {
                prefs.clearSession()
                syncedToken = null
                _authMessage.value = "Your session expired. Please sign in with Google again."
            }
        } catch (_: Exception) {
            // Offline / server unreachable: stay local-first and retry on the next progress change.
        } finally {
            _syncing.value = false
        }
    }

    private suspend fun pushState(token: String, state: UserProgressState) {
        _syncing.value = true
        try {
            AccountApi.saveAppState(token, state.toMerged())
            _lastSyncedAt.value = System.currentTimeMillis()
        } catch (e: ApiException) {
            if (e.status == 401) {
                prefs.clearSession()
                syncedToken = null
                _authMessage.value = "Your session expired. Please sign in with Google again."
            }
        } catch (_: Exception) {
            // Offline: progress remains stored locally and will sync on the next change.
        } finally {
            _syncing.value = false
        }
    }

    init {
        // Whenever local progress changes while signed in, debounce briefly and push the snapshot
        // to the account API. The first change after sign-in / app start pulls, merges and pushes.
        viewModelScope.launch {
            combine(progress, authSession) { p, s -> p to s }
                .distinctUntilChanged { old, new -> old.first == new.first && old.second?.token == new.second?.token }
                .debounce(1200)
                .collect { (p, s) ->
                    val token = s?.token ?: return@collect
                    if (token != syncedToken) {
                        syncedToken = token
                        pullMergeAndPush(token, p)
                    } else {
                        pushState(token, p)
                    }
                }
        }
    }

    /** Called once Credential Manager returns a Google ID token. Verifies it server-side. */
    fun signInWithGoogle(idToken: String) {
        if (_authBusy.value) return
        _authBusy.value = true
        _authMessage.value = null
        viewModelScope.launch {
            try {
                val session = AccountApi.googleSignIn(idToken)
                prefs.saveSession(session)
                _lastSyncedAt.value = null
                // The collector above notices the new token shortly and runs pullMergeAndPush().
            } catch (e: ApiException) {
                _authMessage.value = e.message
            } catch (_: Exception) {
                _authMessage.value = "Could not reach the HeritageAR server. Check your connection and try again."
            } finally {
                _authBusy.value = false
            }
        }
    }

    fun signOut() {
        viewModelScope.launch {
            prefs.clearSession()
            syncedToken = null
            _lastSyncedAt.value = null
            _authMessage.value = null
        }
    }

    fun clearAuthMessage() {
        _authMessage.value = null
    }

    fun setLanguage(lang: AppLanguage) {
        viewModelScope.launch { prefs.setLanguage(lang) }
    }

    fun toggleQuestStep(questId: String, stepIndex: Int) {
        viewModelScope.launch { prefs.toggleQuestStep(questId, stepIndex) }
    }

    fun recordQuizScore(quizId: String, score: Int) {
        viewModelScope.launch { prefs.recordQuizScore(quizId, score) }
    }

    fun toggleSavedNews(newsId: String) {
        viewModelScope.launch { prefs.toggleSavedNews(newsId) }
    }

    fun markMonumentVisited(slug: String) {
        viewModelScope.launch { prefs.markVisited(slug) }
    }

    fun addSubmission(type: String, title: String, description: String, sourceUrl: String) {
        viewModelScope.launch {
            prefs.addSubmission(
                CommunitySubmission(
                    id = UUID.randomUUID().toString().take(8),
                    type = type,
                    title = title.trim(),
                    description = description.trim(),
                    sourceUrl = sourceUrl.trim(),
                    createdAt = System.currentTimeMillis()
                )
            )
        }
    }

    fun openWiki(title: String, subtitle: String, fallbackSummary: String) {
        val lang = progress.value.language
        _wikiModal.value = WikiModalState(
            title = title,
            subtitle = subtitle,
            fallbackSummary = fallbackSummary,
            loading = true
        )
        viewModelScope.launch {
            val article = LiveServices.fetchWikiSummary(title, lang)
            _wikiModal.value = _wikiModal.value?.copy(article = article, loading = false)
        }
    }

    fun closeWiki() {
        _wikiModal.value = null
    }

    fun loadWeather(key: String, lat: Double, lng: Double) {
        if (_weatherMap.value.containsKey(key)) return
        val lang = progress.value.language
        viewModelScope.launch {
            val w = LiveServices.fetchLiveWeather(lat, lng, lang)
            if (w != null) {
                _weatherMap.value = _weatherMap.value + (key to w)
            }
        }
    }

    fun loadNews(force: Boolean = false) {
        if (_newsLoading.value) return
        _newsLoading.value = true
        viewModelScope.launch {
            val fetched = LiveServices.fetchWorldNews(forceRefresh = force)
            if (fetched.isNotEmpty()) {
                _news.value = fetched
            }
            _newsLoading.value = false
        }
    }
}
