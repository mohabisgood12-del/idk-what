package com.heritagear.app.data

import android.content.Context
import com.heritagear.app.R
import org.json.JSONArray
import java.text.Normalizer
import java.util.Locale
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

class HeritageRepository(context: Context) {
    val locations: List<Monument> = loadLocations(context)
    val cameras: List<CameraStation> = loadCameras(context)
    val epochs: List<ChronosEpoch> = loadEpochs(context)
    val civilizations: List<Civilization> = loadCivilizations(context)
    val figures: List<HistoricalFigure> = loadFigures(context)
    val districts: List<DistrictPlace> = loadDistricts(context)
    val quests: List<Quest> = loadQuests(context)
    val quizzes: List<Quiz> = loadQuizzes(context)
    val achievements: List<Achievement> = loadAchievements(context)

    val uniqueCountriesCount: Int = (
        locations.map { it.country } + districts.map { it.country }
        ).distinct().size

    val planets: List<PlanetSpec> = listOf(
        PlanetSpec("mercury", "Merkür", "Mercury", 0xFFA8A29E, 0.30f, 0.22f, 1.45f, false, "0.39 AU", "88 days", "4,879 km", "0", "Güneş'e en yakın ve en hızlı dönen kayalık gezegen.", "Closest and fastest-orbiting rocky planet."),
        PlanetSpec("venus", "Venüs", "Venus", 0xFFFDE68A, 0.48f, 0.31f, 1.05f, false, "0.72 AU", "225 days", "12,104 km", "0", "Kalın CO2 atmosferiyle Güneş Sistemi'nin en sıcak gezegenidir.", "Hottest planet due to a dense CO2 greenhouse atmosphere."),
        PlanetSpec("earth", "Dünya", "Earth", 0xFF38BDF8, 0.54f, 0.41f, 0.85f, false, "1.00 AU", "365.25 days", "12,742 km", "1", "Bilinen tek yaşam ve sıvı okyanus barındıran gezegen.", "Only known world with liquid surface oceans and life."),
        PlanetSpec("mars", "Mars", "Mars", 0xFFF87171, 0.38f, 0.51f, 0.68f, false, "1.52 AU", "687 days", "6,779 km", "2", "En yüksek yanardağ Olympus Mons'a ev sahipliği yapar.", "Home to Olympus Mons, the tallest volcano in the solar system."),
        PlanetSpec("jupiter", "Jüpiter", "Jupiter", 0xFFFDBA74, 0.92f, 0.64f, 0.42f, false, "5.20 AU", "11.9 years", "139,820 km", "95", "En büyük gaz devi; Büyük Kırmızı Leke yüzyıllardır sürer.", "Largest gas giant; the Great Red Spot has raged for centuries."),
        PlanetSpec("saturn", "Satürn", "Saturn", 0xFFFEF08A, 0.78f, 0.78f, 0.32f, true, "9.58 AU", "29.4 years", "116,460 km", "146", "Buz ve kayadan oluşan görkemli halka sistemiyle tanınır.", "Famed for its sweeping system of icy planetary rings."),
        PlanetSpec("uranus", "Uranüs", "Uranus", 0xFF67E8F9, 0.56f, 0.89f, 0.23f, false, "19.2 AU", "84 years", "50,724 km", "28", "98 derece yatık ekseni nedeniyle yan yatmış gibi döner.", "Rotates nearly on its side with an axial tilt of 98 degrees."),
        PlanetSpec("neptune", "Neptün", "Neptune", 0xFF60A5FA, 0.54f, 0.98f, 0.18f, false, "30.1 AU", "165 years", "49,244 km", "16", "En uzak buz devi; saatte 2.000 km'yi aşan rüzgarlar.", "Outermost ice giant hosting supersonic winds over 2,000 km/h.")
    )

    fun findLocationBySlug(slug: String): Monument? =
        locations.firstOrNull { it.slug == slug }

    fun findDistrictById(id: String): DistrictPlace? =
        districts.firstOrNull { it.id == id }

    fun nearbyCameras(lat: Double, lng: Double, maxDistanceKm: Double = 350.0, limit: Int = 6): List<Pair<CameraStation, Double>> =
        cameras
            .map { it to haversineKm(lat, lng, it.latitude, it.longitude) }
            .filter { it.second <= maxDistanceKm }
            .sortedBy { it.second }
            .take(limit)

    fun nearbyMonuments(lat: Double, lng: Double, excludeSlug: String? = null, limit: Int = 5): List<Pair<Monument, Double>> =
        locations
            .filter { it.slug != excludeSlug }
            .map { it to haversineKm(lat, lng, it.latitude, it.longitude) }
            .sortedBy { it.second }
            .take(limit)

    fun relatedMonuments(monument: Monument, limit: Int = 4): List<Monument> =
        locations
            .filter { it.id != monument.id }
            .sortedByDescending {
                (if (it.region == monument.region) 2 else 0) +
                    (if (it.category == monument.category) 2 else 0) +
                    (if (it.country == monument.country) 3 else 0)
            }
            .take(limit)

    fun searchMonuments(query: String, lang: AppLanguage): List<Monument> {
        val q = foldText(query)
        if (q.isEmpty()) return locations
        return locations.filter { m ->
            val hay = foldText(
                "${m.localizedName(lang)} ${m.officialName} ${m.city} ${m.country} ${m.region} ${m.periodLabel} ${m.category} ${m.altNames.joinToString(" ")}"
            )
            hay.contains(q)
        }
    }

    fun searchFigures(query: String, region: String = "ALL", role: String = "ALL"): List<HistoricalFigure> {
        val q = foldText(query)
        return figures.filter { f ->
            (region == "ALL" || f.region == region) &&
                (role == "ALL" || f.role == role) &&
                (q.isEmpty() || foldText("${f.name} ${f.civilization} ${f.role} ${f.region} ${f.summary}").contains(q))
        }
    }

    fun searchCivilizations(query: String, region: String = "ALL"): List<Civilization> {
        val q = foldText(query)
        return civilizations.filter { c ->
            (region == "ALL" || c.region == region) &&
                (q.isEmpty() || foldText("${c.name} ${c.capital} ${c.region} ${c.summary}").contains(q))
        }
    }

    fun searchDistricts(query: String, region: String = "ALL"): List<DistrictPlace> {
        val q = foldText(query)
        return districts.filter { d ->
            (region == "ALL" || d.region == region) &&
                (q.isEmpty() || foldText("${d.name} ${d.parent} ${d.country} ${d.region}").contains(q))
        }
    }

    fun searchCameras(query: String): List<CameraStation> {
        val q = foldText(query)
        if (q.isEmpty()) return cameras
        return cameras.filter { c ->
            foldText("${c.name} ${c.publisher} ${c.category} ${c.coverage}").contains(q)
        }
    }

    fun answerArchiveQuestion(question: String, lang: AppLanguage): ArchiveAnswer {
        val q = foldText(question)
        val tokens = q.split(Regex("\\s+")).filter { it.length >= 3 }
        val matchedMonuments = locations.map { m ->
            val hay = foldText("${m.officialName} ${m.localizedName(lang)} ${m.city} ${m.country} ${m.description} ${m.historicalSignificance} ${m.altNames.joinToString(" ")}")
            val score = tokens.count { hay.contains(it) } +
                if (hay.contains(q) && q.length >= 3) 4 else 0
            m to score
        }.filter { it.second > 0 }.sortedByDescending { it.second }.take(3).map { it.first }

        val matchedFigs = figures.filter { f ->
            val hay = foldText("${f.name} ${f.civilization} ${f.summary}")
            tokens.any { hay.contains(it) }
        }.take(2)

        val matchedCivs = civilizations.filter { c ->
            val hay = foldText("${c.name} ${c.capital} ${c.summary}")
            tokens.any { hay.contains(it) }
        }.take(2)

        val answer = buildString {
            if (matchedMonuments.isEmpty() && matchedFigs.isEmpty() && matchedCivs.isEmpty()) {
                append(
                    when (lang) {
                        AppLanguage.TR -> "Yerel arşivde doğrudan eşleşme bulunamadı. Canlı Wikipedia aramasıyla güncel kaynaklı özet getirilebilir."
                        AppLanguage.AR -> "لم يتم العثور على تطابق مباشر في الأرشيف المحلي. يمكنك البحث مباشرة في ويكيبيديا."
                        AppLanguage.EN -> "No direct match found in the local archive. Try Prime Research for live Wikipedia lookup."
                    }
                )
            } else {
                matchedMonuments.firstOrNull()?.let { m ->
                    append("${m.localizedName(lang)} (${m.city}, ${m.country} · ${m.constructionDateText})\n\n")
                    append(m.localizedDescription(lang))
                    if (m.localizedSignificance(lang).isNotBlank()) {
                        append("\n\n${m.localizedSignificance(lang)}")
                    }
                }
                if (matchedFigs.isNotEmpty()) {
                    if (isNotEmpty()) append("\n\n")
                    append(if (lang == AppLanguage.TR) "İlgili figürler: " else "Related figures: ")
                    append(matchedFigs.joinToString(" • ") { "${it.name} (${formatYear(it.birthYear, lang)}–${formatYear(it.deathYear, lang, it.isLiving)})" })
                }
                if (matchedCivs.isNotEmpty()) {
                    if (isNotEmpty()) append("\n\n")
                    append(if (lang == AppLanguage.TR) "İlgili medeniyetler: " else "Related civilizations: ")
                    append(matchedCivs.joinToString(" • ") { "${it.name} (${it.capital})" })
                }
            }
        }

        val citations = matchedMonuments.mapNotNull { m ->
            m.wikipediaUrl?.let { m.localizedName(lang) to it }
        }
        return ArchiveAnswer(
            text = answer,
            citations = citations,
            suggestions = matchedMonuments
        )
    }

    data class ArchiveAnswer(
        val text: String,
        val citations: List<Pair<String, String>>,
        val suggestions: List<Monument>
    )

    companion object {
        fun foldText(input: String): String {
            val normalized = Normalizer.normalize(input.lowercase(Locale.ROOT), Normalizer.Form.NFD)
            return normalized
                .replace(Regex("\\p{M}+"), "")
                .replace('ı', 'i')
                .replace('ğ', 'g')
                .replace('ş', 's')
                .replace('ç', 'c')
                .replace('ö', 'o')
                .replace('ü', 'u')
                .trim()
        }

        fun haversineKm(lat1: Double, lon1: Double, lat2: Double, lon2: Double): Double {
            val r = 6371.0
            val dLat = Math.toRadians(lat2 - lat1)
            val dLon = Math.toRadians(lon2 - lon1)
            val a = sin(dLat / 2) * sin(dLat / 2) +
                cos(Math.toRadians(lat1)) * cos(Math.toRadians(lat2)) *
                sin(dLon / 2) * sin(dLon / 2)
            return r * 2 * atan2(sqrt(a), sqrt(1 - a))
        }

        fun drawableResFor(name: String?): Int? = when (name) {
            "img_hagia_sophia" -> R.drawable.img_hagia_sophia
            "img_sultan_ahmed" -> R.drawable.img_sultan_ahmed
            "img_topkapi_palace" -> R.drawable.img_topkapi_palace
            "img_basilica_cistern" -> R.drawable.img_basilica_cistern
            "img_galata_tower" -> R.drawable.img_galata_tower
            "img_maidens_tower" -> R.drawable.img_maidens_tower
            "img_colosseum" -> R.drawable.img_colosseum
            "img_acropolis" -> R.drawable.img_acropolis
            "img_eiffel_tower" -> R.drawable.img_eiffel_tower
            "img_alhambra" -> R.drawable.img_alhambra
            "img_great_pyramids" -> R.drawable.img_great_pyramids
            "img_petra" -> R.drawable.img_petra
            "img_taj_mahal" -> R.drawable.img_taj_mahal
            "img_angkor_wat" -> R.drawable.img_angkor_wat
            "img_great_wall" -> R.drawable.img_great_wall
            "img_fushimi_inari" -> R.drawable.img_fushimi_inari
            "img_machu_picchu" -> R.drawable.img_machu_picchu
            else -> null
        }

        private fun readAsset(context: Context, fileName: String): String =
            context.assets.open(fileName).bufferedReader(Charsets.UTF_8).use { it.readText() }

        private fun loadLocations(context: Context): List<Monument> {
            val arr = JSONArray(readAsset(context, "locations.json"))
            return buildList(arr.length()) {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    val altArr = o.optJSONArray("altNames") ?: JSONArray()
                    val histArr = o.optJSONArray("historicalNames") ?: JSONArray()
                    val trObj = o.optJSONObject("translations")
                    val trMap = buildMap<String, LocalizedText> {
                        trObj?.keys()?.forEach { k ->
                            val t = trObj.optJSONObject(k) ?: return@forEach
                            put(
                                k,
                                LocalizedText(
                                    name = t.optString("name"),
                                    description = t.optString("description"),
                                    historicalSignificance = t.optString("historicalSignificance"),
                                    periodLabel = t.optString("periodLabel")
                                )
                            )
                        }
                    }
                    val pObj = o.optJSONObject("presentInfo")
                    val presentInfo = pObj?.let {
                        PresentInfo(
                            presentName = it.optString("presentName"),
                            accessibility = it.optString("accessibility"),
                            openingHours = it.optString("openingHours"),
                            restorationStatus = it.optString("restorationStatus"),
                            visitorInfo = it.optString("visitorInfo"),
                            recentUpdates = it.optString("recentUpdates"),
                            officialUrl = it.optString("officialUrl").takeIf { s -> s.isNotBlank() && s != "null" }
                        )
                    }
                    val tlArr = o.optJSONArray("timeline") ?: JSONArray()
                    val timeline = buildList {
                        for (j in 0 until tlArr.length()) {
                            val ev = tlArr.getJSONObject(j)
                            add(
                                TimelineEvent(
                                    id = ev.optString("id"),
                                    title = ev.optString("title"),
                                    description = ev.optString("description"),
                                    startYear = if (ev.isNull("startYear")) null else ev.optInt("startYear"),
                                    endYear = if (ev.isNull("endYear")) null else ev.optInt("endYear"),
                                    periodLabel = ev.optString("periodLabel"),
                                    verificationStatus = ev.optString("verificationStatus", "VERIFIED"),
                                    sourceTitle = ev.optString("sourceTitle").takeIf { s -> s.isNotBlank() && s != "null" },
                                    sourceUrl = ev.optString("sourceUrl").takeIf { s -> s.isNotBlank() && s != "null" }
                                )
                            )
                        }
                    }
                    val cpArr = o.optJSONArray("comparisons") ?: JSONArray()
                    val comparisons = buildList {
                        for (j in 0 until cpArr.length()) {
                            val c = cpArr.getJSONObject(j)
                            add(
                                ComparisonItem(
                                    title = c.optString("title"),
                                    viewpointNote = c.optString("viewpointNote"),
                                    historicalLabel = c.optString("historicalLabel"),
                                    historicalYear = c.optString("historicalYear"),
                                    historicalDetail = c.optString("historicalDetail"),
                                    currentLabel = c.optString("currentLabel"),
                                    currentYear = c.optString("currentYear"),
                                    currentDetail = c.optString("currentDetail"),
                                    drawableName = c.optString("drawable").takeIf { s -> s.isNotBlank() && s != "null" }
                                )
                            )
                        }
                    }
                    add(
                        Monument(
                            id = o.optString("id"),
                            slug = o.optString("slug"),
                            officialName = o.optString("officialName"),
                            altNames = (0 until altArr.length()).map { altArr.getString(it) },
                            historicalNames = (0 until histArr.length()).map { histArr.getString(it) },
                            description = o.optString("description"),
                            city = o.optString("city"),
                            region = o.optString("region"),
                            country = o.optString("country"),
                            latitude = o.optDouble("latitude"),
                            longitude = o.optDouble("longitude"),
                            category = o.optString("category"),
                            periodSlug = o.optString("periodSlug"),
                            periodLabel = o.optString("periodLabel"),
                            constructionDateText = o.optString("constructionDateText"),
                            currentCondition = o.optString("currentCondition"),
                            historicalSignificance = o.optString("historicalSignificance"),
                            verificationStatus = o.optString("verificationStatus", "VERIFIED"),
                            confidence = o.optString("confidence", "HIGH"),
                            wikipediaUrl = o.optString("wikipediaUrl").takeIf { s -> s.isNotBlank() && s != "null" },
                            accessionCode = o.optString("accessionCode"),
                            drawableName = o.optString("drawable").takeIf { s -> s.isNotBlank() && s != "null" },
                            translations = trMap,
                            presentInfo = presentInfo,
                            timeline = timeline,
                            comparisons = comparisons,
                            hasAr = o.optBoolean("hasAr", false),
                            arPreset = o.optString("arPreset", "domed-basilica")
                        )
                    )
                }
            }
        }

        private fun loadCameras(context: Context): List<CameraStation> {
            val arr = JSONArray(readAsset(context, "cameras.json"))
            return buildList(arr.length()) {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        CameraStation(
                            id = o.optString("id"),
                            locationId = o.optString("locationId").takeIf { s -> s.isNotBlank() && s != "null" },
                            name = o.optString("name"),
                            publisher = o.optString("publisher"),
                            publisherWebsite = o.optString("publisherWebsite"),
                            category = o.optString("category"),
                            latitude = o.optDouble("latitude"),
                            longitude = o.optDouble("longitude"),
                            viewerPageUrl = o.optString("viewerPageUrl"),
                            embeddable = o.optBoolean("embeddable", false),
                            coverage = o.optString("coverage"),
                            authorizationState = o.optString("authorizationState", "AUTHORIZED"),
                            lastKnownStatus = o.optString("lastKnownStatus", "AVAILABLE")
                        )
                    )
                }
            }
        }

        private fun loadEpochs(context: Context): List<ChronosEpoch> {
            val arr = JSONArray(readAsset(context, "epochs.json"))
            return buildList(arr.length()) {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        ChronosEpoch(
                            id = o.optString("id"),
                            labelTr = o.optString("labelTr"),
                            labelEn = o.optString("labelEn"),
                            startYear = o.optInt("startYear"),
                            endYear = o.optInt("endYear"),
                            colorHex = o.optString("color", "#38BDF8"),
                            summaryTr = o.optString("summaryTr"),
                            summaryEn = o.optString("summaryEn")
                        )
                    )
                }
            }
        }

        private fun loadCivilizations(context: Context): List<Civilization> {
            val arr = JSONArray(readAsset(context, "civilizations.json"))
            return buildList(arr.length()) {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        Civilization(
                            id = o.optString("id"),
                            name = o.optString("name"),
                            region = o.optString("region"),
                            startYear = o.optInt("startYear"),
                            endYear = o.optInt("endYear"),
                            capital = o.optString("capital"),
                            summary = o.optString("summary"),
                            wikiTitle = o.optString("wikiTitle", o.optString("name"))
                        )
                    )
                }
            }
        }

        private fun loadFigures(context: Context): List<HistoricalFigure> {
            val arr = JSONArray(readAsset(context, "figures.json"))
            return buildList(arr.length()) {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        HistoricalFigure(
                            id = o.optString("id"),
                            name = o.optString("name"),
                            role = o.optString("role"),
                            civilization = o.optString("civilization"),
                            region = o.optString("region"),
                            birthYear = o.optInt("birthYear"),
                            deathYear = o.optInt("deathYear"),
                            summary = o.optString("summary"),
                            wikiTitle = o.optString("wikiTitle", o.optString("name"))
                        )
                    )
                }
            }
        }

        private fun loadDistricts(context: Context): List<DistrictPlace> {
            val arr = JSONArray(readAsset(context, "districts.json"))
            return buildList(arr.length()) {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        DistrictPlace(
                            id = "dist-$i-${o.optString("name").lowercase(Locale.ROOT).filter { it.isLetterOrDigit() }}",
                            name = o.optString("name"),
                            parent = o.optString("parent"),
                            country = o.optString("country"),
                            region = o.optString("region"),
                            latitude = o.optDouble("lat"),
                            longitude = o.optDouble("lng"),
                            kind = o.optString("kind", "district")
                        )
                    )
                }
            }
        }

        private fun loadQuests(context: Context): List<Quest> {
            val arr = JSONArray(readAsset(context, "quests.json"))
            return buildList(arr.length()) {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    val sArr = o.optJSONArray("steps") ?: JSONArray()
                    val steps = buildList {
                        for (j in 0 until sArr.length()) {
                            val s = sArr.getJSONObject(j)
                            add(
                                QuestStep(
                                    title = s.optString("title"),
                                    description = s.optString("description"),
                                    locationSlug = s.optString("locationSlug").takeIf { it.isNotBlank() && it != "null" }
                                )
                            )
                        }
                    }
                    add(
                        Quest(
                            id = o.optString("id"),
                            title = o.optString("title"),
                            description = o.optString("description"),
                            difficulty = o.optString("difficulty", "Easy"),
                            estimatedMinutes = o.optInt("estimatedMinutes", 45),
                            reward = o.optString("reward"),
                            steps = steps
                        )
                    )
                }
            }
        }

        private fun loadQuizzes(context: Context): List<Quiz> {
            val arr = JSONArray(readAsset(context, "quizzes.json"))
            return buildList(arr.length()) {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    val qArr = o.optJSONArray("questions") ?: JSONArray()
                    val qs = buildList {
                        for (j in 0 until qArr.length()) {
                            val q = qArr.getJSONObject(j)
                            val opts = q.optJSONArray("options") ?: JSONArray()
                            add(
                                QuizQuestion(
                                    id = q.optString("id", "q-$j"),
                                    question = q.optString("question"),
                                    options = (0 until opts.length()).map { opts.getString(it) },
                                    correctIndex = q.optInt("correctIndex", 0),
                                    explanation = q.optString("explanation"),
                                    sourceLabel = q.optString("sourceLabel"),
                                    sourceUrl = q.optString("sourceUrl").takeIf { it.isNotBlank() && it != "null" }
                                )
                            )
                        }
                    }
                    add(
                        Quiz(
                            id = o.optString("id"),
                            title = o.optString("title"),
                            description = o.optString("description"),
                            locationSlug = o.optString("locationSlug").takeIf { it.isNotBlank() && it != "null" },
                            questions = qs
                        )
                    )
                }
            }
        }

        private fun loadAchievements(context: Context): List<Achievement> {
            val arr = JSONArray(readAsset(context, "achievements.json"))
            return buildList(arr.length()) {
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    add(
                        Achievement(
                            id = o.optString("id"),
                            slug = o.optString("slug"),
                            title = o.optString("title"),
                            description = o.optString("description"),
                            criteria = o.optString("criteria")
                        )
                    )
                }
            }
        }
    }
}
