package com.heritagear.app.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.CommunitySubmission
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.data.LiveServices
import com.heritagear.app.data.LiveWeather
import com.heritagear.app.data.NewsArticle
import com.heritagear.app.data.PreferencesManager
import com.heritagear.app.data.UserProgressState
import com.heritagear.app.data.WikiArticle
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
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
