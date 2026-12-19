package com.heritagear.app.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.Locale

object LiveServices {
    private const val UA = "HeritageAR-Android/1.0"
    private val weatherCache = mutableMapOf<String, Pair<Long, LiveWeather>>()
    private val wikiCache = mutableMapOf<String, Pair<Long, WikiArticle?>>()
    private var cachedNews: Pair<Long, List<NewsArticle>>? = null

    private fun httpGet(urlString: String, timeoutMs: Int = 6000): String? {
        return runCatching {
            val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = timeoutMs
                readTimeout = timeoutMs
                setRequestProperty("User-Agent", UA)
                setRequestProperty("Accept", "application/json, text/xml, */*")
            }
            try {
                if (conn.responseCode in 200..299) {
                    conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                } else {
                    null
                }
            } finally {
                conn.disconnect()
            }
        }.getOrNull()
    }

    private fun weatherCodeLabel(code: Int, lang: AppLanguage): String = when {
        code == 0 -> if (lang == AppLanguage.TR) "Açık" else if (lang == AppLanguage.AR) "صافي" else "Clear sky"
        code in 1..2 -> if (lang == AppLanguage.TR) "Parçalı bulutlu" else if (lang == AppLanguage.AR) "غائم جزئياً" else "Partly cloudy"
        code == 3 -> if (lang == AppLanguage.TR) "Kapalı" else if (lang == AppLanguage.AR) "غائم" else "Overcast"
        code in 45..48 -> if (lang == AppLanguage.TR) "Sisli" else if (lang == AppLanguage.AR) "ضبابي" else "Misty / Fog"
        code in 51..57 -> if (lang == AppLanguage.TR) "Hafif çisenti" else if (lang == AppLanguage.AR) "رذاذ خفيف" else "Light drizzle"
        code in 61..67 -> if (lang == AppLanguage.TR) "Yağmurlu" else if (lang == AppLanguage.AR) "ممطر" else "Rain"
        code in 71..77 -> if (lang == AppLanguage.TR) "Karlı" else if (lang == AppLanguage.AR) "ثلوج" else "Snow"
        code in 80..82 -> if (lang == AppLanguage.TR) "Sağanak" else if (lang == AppLanguage.AR) "زخات مطر" else "Passing showers"
        code >= 95 -> if (lang == AppLanguage.TR) "Fırtına" else if (lang == AppLanguage.AR) "عاصفة رعدية" else "Thunderstorm"
        else -> if (lang == AppLanguage.TR) "Değişken" else if (lang == AppLanguage.AR) "متقلب" else "Variable"
    }

    suspend fun fetchLiveWeather(lat: Double, lng: Double, lang: AppLanguage): LiveWeather? =
        withContext(Dispatchers.IO) {
            val key = String.format(Locale.US, "%.2f,%.2f:%s", lat, lng, lang.code)
            weatherCache[key]?.let { (at, data) ->
                if (System.currentTimeMillis() - at < 15 * 60 * 1000L) return@withContext data
            }
            val url = String.format(
                Locale.US,
                "https://api.open-meteo.com/v1/forecast?latitude=%.4f&longitude=%.4f&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,cloud_cover,wind_speed_10m",
                lat,
                lng
            )
            val raw = httpGet(url, 4500) ?: return@withContext null
            runCatching {
                val cur = JSONObject(raw).getJSONObject("current")
                val code = cur.optInt("weather_code", 0)
                val w = LiveWeather(
                    temperatureC = cur.optDouble("temperature_2m", 0.0),
                    feelsLikeC = cur.optDouble("apparent_temperature", 0.0),
                    windKmh = cur.optDouble("wind_speed_10m", 0.0),
                    humidityPct = cur.optInt("relative_humidity_2m", 0),
                    cloudCoverPct = cur.optInt("cloud_cover", 0),
                    isDay = cur.optInt("is_day", 1) == 1,
                    weatherCode = code,
                    conditionLabel = weatherCodeLabel(code, lang)
                )
                weatherCache[key] = System.currentTimeMillis() to w
                w
            }.getOrNull()
        }

    suspend fun fetchWikiSummary(title: String, lang: AppLanguage): WikiArticle? =
        withContext(Dispatchers.IO) {
            val clean = title.trim()
            if (clean.isEmpty()) return@withContext null
            val cacheKey = "${lang.code}:${clean.lowercase(Locale.ROOT)}"
            wikiCache[cacheKey]?.let { (at, data) ->
                if (System.currentTimeMillis() - at < 30 * 60 * 1000L) return@withContext data
            }
            suspend fun tryLang(l: String, t: String): WikiArticle? {
                val encoded = URLEncoder.encode(t.replace(" ", "_"), "UTF-8")
                val url = "https://$l.wikipedia.org/api/rest_v1/page/summary/$encoded"
                val raw = httpGet(url, 5000) ?: return null
                return runCatching {
                    val json = JSONObject(raw)
                    val extract = json.optString("extract", "")
                    if (extract.isBlank() || json.optString("type") == "disambiguation") return@runCatching null
                    val thumb = json.optJSONObject("thumbnail")?.optString("source")?.takeIf { it.isNotBlank() }
                        ?: json.optJSONObject("originalimage")?.optString("source")?.takeIf { it.isNotBlank() }
                    val pageUrl = json.optJSONObject("content_urls")
                        ?.optJSONObject("desktop")
                        ?.optString("page")
                        ?.takeIf { it.isNotBlank() }
                    WikiArticle(
                        title = json.optString("title", t),
                        extract = extract,
                        thumbnailUrl = thumb,
                        url = pageUrl,
                        lang = l
                    )
                }.getOrNull()
            }

            var result = if (lang == AppLanguage.EN) {
                tryLang("en", clean)
            } else {
                coroutineScope {
                    val primary = async { tryLang(lang.code, clean) }
                    val fallback = async { tryLang("en", clean) }
                    primary.await() ?: fallback.await()
                }
            }

            if (result == null) {
                val hits = searchWiki(clean, lang, 3)
                if (hits.isNotEmpty()) {
                    result = tryLang(hits.first().lang, hits.first().title)
                }
            }
            wikiCache[cacheKey] = System.currentTimeMillis() to result
            result
        }

    suspend fun searchWiki(query: String, lang: AppLanguage, limit: Int = 8): List<WikiSearchHit> =
        withContext(Dispatchers.IO) {
            val clean = query.trim()
            if (clean.length < 2) return@withContext emptyList()
            fun queryOne(l: String): List<WikiSearchHit> {
                val encoded = URLEncoder.encode(clean, "UTF-8")
                val url = "https://$l.wikipedia.org/w/api.php?action=query&list=search&srsearch=$encoded&srlimit=$limit&format=json&utf8=1"
                val raw = httpGet(url, 5000) ?: return emptyList()
                return runCatching {
                    val arr = JSONObject(raw).optJSONObject("query")?.optJSONArray("search") ?: return@runCatching emptyList()
                    buildList {
                        for (i in 0 until arr.length()) {
                            val item = arr.getJSONObject(i)
                            val title = item.optString("title")
                            if (title.isBlank()) continue
                            val snippet = stripHtml(item.optString("snippet", ""))
                            val pageUrl = "https://$l.wikipedia.org/wiki/${URLEncoder.encode(title.replace(" ", "_"), "UTF-8")}"
                            add(WikiSearchHit(title = title, snippet = snippet, url = pageUrl, lang = l))
                        }
                    }
                }.getOrDefault(emptyList())
            }

            if (lang == AppLanguage.EN) {
                queryOne("en")
            } else {
                coroutineScope {
                    val p = async { queryOne(lang.code) }
                    val e = async { queryOne("en") }
                    val combined = mutableListOf<WikiSearchHit>()
                    val seen = mutableSetOf<String>()
                    (p.await() + e.await()).forEach { hit ->
                        val k = hit.title.lowercase(Locale.ROOT)
                        if (combined.size < limit && seen.add(k)) combined.add(hit)
                    }
                    combined
                }
            }
        }

    private val rssFeeds = listOf(
        "BBC World" to "https://feeds.bbci.co.uk/news/world/rss.xml",
        "Al Jazeera" to "https://www.aljazeera.com/xml/rss/all.xml",
        "DW World" to "https://rss.dw.com/xml/rss-en-world"
    )

    suspend fun fetchWorldNews(forceRefresh: Boolean = false): List<NewsArticle> =
        withContext(Dispatchers.IO) {
            cachedNews?.let { (at, list) ->
                if (!forceRefresh && list.isNotEmpty() && System.currentTimeMillis() - at < 10 * 60 * 1000L) {
                    return@withContext list
                }
            }
            val collected = coroutineScope {
                rssFeeds.map { (source, url) ->
                    async {
                        val xml = httpGet(url, 6000) ?: return@async emptyList()
                        parseRss(xml, source)
                    }
                }.flatMap { it.await() }
            }
            if (collected.isNotEmpty()) {
                cachedNews = System.currentTimeMillis() to collected
            }
            collected
        }

    private fun parseRss(xml: String, source: String): List<NewsArticle> {
        val items = mutableListOf<NewsArticle>()
        val itemRegex = Regex("<item\\b[\\s\\S]*?</item>", RegexOption.IGNORE_CASE)
        val titleRegex = Regex("<title\\b[^>]*>([\\s\\S]*?)</title>", RegexOption.IGNORE_CASE)
        val linkRegex = Regex("<link\\b[^>]*>([\\s\\S]*?)</link>", RegexOption.IGNORE_CASE)
        val descRegex = Regex("<description\\b[^>]*>([\\s\\S]*?)</description>", RegexOption.IGNORE_CASE)
        val dateRegex = Regex("<pubDate\\b[^>]*>([\\s\\S]*?)</pubDate>", RegexOption.IGNORE_CASE)

        itemRegex.findAll(xml).take(16).forEachIndexed { idx, match ->
            val block = match.value
            val title = titleRegex.find(block)?.groupValues?.get(1)?.let(::stripHtml) ?: ""
            val link = linkRegex.find(block)?.groupValues?.get(1)?.let(::stripHtml) ?: ""
            if (title.isBlank() || !link.startsWith("https://")) return@forEachIndexed
            val summary = descRegex.find(block)?.groupValues?.get(1)?.let(::stripHtml)?.take(240) ?: ""
            val pubDate = dateRegex.find(block)?.groupValues?.get(1)?.let(::stripHtml) ?: ""
            val id = "${source.lowercase(Locale.ROOT).replace(" ", "-")}-$idx-${title.take(10).filter { it.isLetterOrDigit() }}"
            items.add(
                NewsArticle(
                    id = id,
                    title = title,
                    link = link,
                    source = source,
                    region = classifyRegion("$title $summary"),
                    publishedAt = pubDate,
                    summary = summary
                )
            )
        }
        return items
    }

    private fun classifyRegion(text: String): String {
        val t = text.lowercase(Locale.ROOT)
        return when {
            Regex("turkey|türkiye|istanbul|ankara|europe|ukraine|france|germany|britain|italy|spain|greece|poland|\\beu\\b|\\buk\\b").containsMatchIn(t) -> "Europe"
            Regex("gaza|israel|iran|iraq|syria|lebanon|saudi|egypt|jordan|yemen|middle east|qatar|uae").containsMatchIn(t) -> "MENA"
            Regex("china|japan|india|korea|pakistan|taiwan|asia|indonesia|vietnam|thailand").containsMatchIn(t) -> "Asia"
            Regex("usa|america|canada|mexico|brazil|argentina|peru|chile|congress").containsMatchIn(t) -> "Americas"
            Regex("africa|sudan|kenya|nigeria|congo|ethiopia|ghana|morocco|somalia").containsMatchIn(t) -> "Africa"
            else -> "Global"
        }
    }

    private fun stripHtml(raw: String): String {
        return raw
            .replace(Regex("<!\\[CDATA\\[([\\s\\S]*?)]]>"), "$1")
            .replace(Regex("<[^>]+>"), " ")
            .replace("&amp;", "&")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&quot;", "\"")
            .replace("&#39;", "'")
            .replace("&nbsp;", " ")
            .replace(Regex("\\s+"), " ")
            .trim()
    }
}
