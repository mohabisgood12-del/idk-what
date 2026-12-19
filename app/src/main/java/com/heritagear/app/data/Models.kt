package com.heritagear.app.data

enum class AppLanguage(val code: String, val label: String, val isRtl: Boolean = false) {
    TR("tr", "TR", false),
    EN("en", "EN", false),
    AR("ar", "AR", true);

    companion object {
        fun fromCode(code: String): AppLanguage =
            entries.firstOrNull { it.code == code } ?: TR
    }
}

data class LocalizedText(
    val name: String,
    val description: String,
    val historicalSignificance: String,
    val periodLabel: String
)

data class TimelineEvent(
    val id: String,
    val title: String,
    val description: String,
    val startYear: Int?,
    val endYear: Int?,
    val periodLabel: String,
    val verificationStatus: String,
    val sourceTitle: String?,
    val sourceUrl: String?
)

data class ComparisonItem(
    val title: String,
    val viewpointNote: String,
    val historicalLabel: String,
    val historicalYear: String,
    val historicalDetail: String,
    val currentLabel: String,
    val currentYear: String,
    val currentDetail: String,
    val drawableName: String?
)

data class PresentInfo(
    val presentName: String,
    val accessibility: String,
    val openingHours: String,
    val restorationStatus: String,
    val visitorInfo: String,
    val recentUpdates: String,
    val officialUrl: String?
)

data class Monument(
    val id: String,
    val slug: String,
    val officialName: String,
    val altNames: List<String>,
    val historicalNames: List<String>,
    val description: String,
    val city: String,
    val region: String,
    val country: String,
    val latitude: Double,
    val longitude: Double,
    val category: String,
    val periodSlug: String,
    val periodLabel: String,
    val constructionDateText: String,
    val currentCondition: String,
    val historicalSignificance: String,
    val verificationStatus: String,
    val confidence: String,
    val wikipediaUrl: String?,
    val accessionCode: String,
    val drawableName: String?,
    val translations: Map<String, LocalizedText>,
    val presentInfo: PresentInfo?,
    val timeline: List<TimelineEvent>,
    val comparisons: List<ComparisonItem>,
    val hasAr: Boolean,
    val arPreset: String
) {
    fun localizedName(lang: AppLanguage): String =
        translations[lang.code]?.name?.takeIf { it.isNotBlank() } ?: officialName

    fun localizedDescription(lang: AppLanguage): String =
        translations[lang.code]?.description?.takeIf { it.isNotBlank() } ?: description

    fun localizedSignificance(lang: AppLanguage): String =
        translations[lang.code]?.historicalSignificance?.takeIf { it.isNotBlank() } ?: historicalSignificance

    fun localizedPeriod(lang: AppLanguage): String =
        translations[lang.code]?.periodLabel?.takeIf { it.isNotBlank() } ?: periodLabel

    val macroRegion: String
        get() = if (country == "Türkiye" || country == "Turkey") "Türkiye" else region
}

data class CameraStation(
    val id: String,
    val locationId: String?,
    val name: String,
    val publisher: String,
    val publisherWebsite: String,
    val category: String,
    val latitude: Double,
    val longitude: Double,
    val viewerPageUrl: String,
    val embeddable: Boolean,
    val coverage: String,
    val authorizationState: String,
    val lastKnownStatus: String
)

data class ChronosEpoch(
    val id: String,
    val labelTr: String,
    val labelEn: String,
    val startYear: Int,
    val endYear: Int,
    val colorHex: String,
    val summaryTr: String,
    val summaryEn: String
) {
    fun label(lang: AppLanguage): String = if (lang == AppLanguage.TR) labelTr else labelEn
    fun summary(lang: AppLanguage): String = if (lang == AppLanguage.TR) summaryTr else summaryEn
}

data class Civilization(
    val id: String,
    val name: String,
    val region: String,
    val startYear: Int,
    val endYear: Int,
    val capital: String,
    val summary: String,
    val wikiTitle: String
)

data class HistoricalFigure(
    val id: String,
    val name: String,
    val role: String,
    val civilization: String,
    val region: String,
    val birthYear: Int,
    val deathYear: Int,
    val summary: String,
    val wikiTitle: String
) {
    val isLiving: Boolean get() = deathYear >= 2026
}

data class DistrictPlace(
    val id: String,
    val name: String,
    val parent: String,
    val country: String,
    val region: String,
    val latitude: Double,
    val longitude: Double,
    val kind: String
)

data class QuestStep(
    val title: String,
    val description: String,
    val locationSlug: String?
)

data class Quest(
    val id: String,
    val title: String,
    val description: String,
    val difficulty: String,
    val estimatedMinutes: Int,
    val reward: String,
    val steps: List<QuestStep>
)

data class QuizQuestion(
    val id: String,
    val question: String,
    val options: List<String>,
    val correctIndex: Int,
    val explanation: String,
    val sourceLabel: String,
    val sourceUrl: String?
)

data class Quiz(
    val id: String,
    val title: String,
    val description: String,
    val locationSlug: String?,
    val questions: List<QuizQuestion>
)

data class Achievement(
    val id: String,
    val slug: String,
    val title: String,
    val description: String,
    val criteria: String
)

data class LiveWeather(
    val temperatureC: Double,
    val feelsLikeC: Double,
    val windKmh: Double,
    val humidityPct: Int,
    val cloudCoverPct: Int,
    val isDay: Boolean,
    val weatherCode: Int,
    val conditionLabel: String
)

data class WikiArticle(
    val title: String,
    val extract: String,
    val thumbnailUrl: String?,
    val url: String?,
    val lang: String
)

data class WikiSearchHit(
    val title: String,
    val snippet: String,
    val url: String,
    val lang: String
)

data class NewsArticle(
    val id: String,
    val title: String,
    val link: String,
    val source: String,
    val region: String,
    val publishedAt: String,
    val summary: String
)

data class CommunitySubmission(
    val id: String,
    val type: String,
    val title: String,
    val description: String,
    val sourceUrl: String,
    val createdAt: Long
)

data class PlanetSpec(
    val id: String,
    val nameTr: String,
    val nameEn: String,
    val colorLong: Long,
    val radius: Float,
    val orbit: Float,
    val speed: Float,
    val hasRing: Boolean = false,
    val distanceAu: String,
    val orbitalPeriod: String,
    val diameterKm: String,
    val moons: String,
    val factTr: String,
    val factEn: String
) {
    fun name(lang: AppLanguage): String = if (lang == AppLanguage.TR) nameTr else nameEn
    fun fact(lang: AppLanguage): String = if (lang == AppLanguage.TR) factTr else factEn
}
