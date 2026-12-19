package com.heritagear.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.data.LiveServices
import com.heritagear.app.data.WikiArticle
import com.heritagear.app.data.WikiSearchHit
import com.heritagear.app.data.formatYear
import com.heritagear.app.ui.components.GlassBadge
import com.heritagear.app.ui.components.GlassCard
import com.heritagear.app.ui.components.GlassPanel
import com.heritagear.app.ui.components.GlassPillChip
import com.heritagear.app.ui.components.GlassPrimaryButton
import com.heritagear.app.ui.components.GlassSearchField
import com.heritagear.app.ui.components.openExternalUrl
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.EmeraldAccent
import com.heritagear.app.ui.theme.SkyAccent
import com.heritagear.app.ui.theme.TextMuted
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch

private val RESEARCH_SUGGESTIONS = listOf(
    "Mustafa Kemal Atatürk",
    "Mimar Sinan",
    "İstanbul",
    "Roma İmparatorluğu",
    "Leonardo da Vinci",
    "Göbeklitepe",
    "Cleopatra",
    "Nikola Tesla"
)

@Composable
fun ResearchScreen(
    initialQuery: String?,
    repo: HeritageRepository,
    lang: AppLanguage,
    onOpenMonument: (String) -> Unit,
    onOpenWiki: (String, String, String) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var input by remember { mutableStateOf(initialQuery.orEmpty()) }
    var activeQuery by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var wikiPrimary by remember { mutableStateOf<WikiArticle?>(null) }
    var wikiHits by remember { mutableStateOf<List<WikiSearchHit>>(emptyList()) }

    fun executeSearch(term: String) {
        val clean = term.trim()
        if (clean.length < 2) return
        activeQuery = clean
        loading = true
        scope.launch {
            coroutineScope {
                val p = async { LiveServices.fetchWikiSummary(clean, lang) }
                val r = async { LiveServices.searchWiki(clean, lang, limit = 8) }
                wikiPrimary = p.await()
                wikiHits = r.await()
            }
            loading = false
        }
    }

    LaunchedEffect(initialQuery) {
        if (!initialQuery.isNullOrBlank() && initialQuery.trim().length >= 2) {
            input = initialQuery
            executeSearch(initialQuery)
        }
    }

    val matchedMonuments = remember(activeQuery, lang) {
        if (activeQuery.isBlank()) emptyList() else repo.searchMonuments(activeQuery, lang).take(8)
    }
    val matchedFigures = remember(activeQuery) {
        if (activeQuery.isBlank()) emptyList() else repo.searchFigures(activeQuery).take(10)
    }
    val matchedCivs = remember(activeQuery) {
        if (activeQuery.isBlank()) emptyList() else repo.searchCivilizations(activeQuery).take(8)
    }
    val matchedDistricts = remember(activeQuery) {
        if (activeQuery.isBlank()) emptyList() else repo.searchDistricts(activeQuery).take(8)
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            GlassPanel {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(Icons.Default.AutoAwesome, contentDescription = null, tint = SkyAccent, modifier = Modifier.size(16.dp))
                    Text(
                        text = if (lang == AppLanguage.TR) "BİRLEŞİK ARAŞTIRMA · ARŞİV + CANLI WIKIPEDIA"
                        else "UNIFIED RESEARCH · ARCHIVE + LIVE WIKIPEDIA",
                        style = MaterialTheme.typography.labelMedium
                    )
                }
                Spacer(Modifier.height(8.dp))
                Text(
                    text = if (lang == AppLanguage.TR) "Ne ararsan hepsi tek ekranda."
                    else "Search anything across history & the world.",
                    style = MaterialTheme.typography.headlineLarge
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = if (lang == AppLanguage.TR)
                        "72 anıt, 356 figür, 218 medeniyet, 301 ilçe ve canlı Wikipedia makalelerini paralel tarar."
                    else "Searches 72 monuments, 356 figures, 218 civilizations, 301 districts, and live Wikipedia simultaneously.",
                    style = MaterialTheme.typography.bodyMedium
                )
                Spacer(Modifier.height(12.dp))
                GlassSearchField(
                    value = input,
                    onValueChange = { input = it },
                    placeholder = if (lang == AppLanguage.TR) "Kişi, şehir, medeniyet veya anıt yazın…" else "Search person, city, empire, or site…",
                    testTag = "research_search_input",
                    onSearch = { executeSearch(input) }
                )
                Spacer(Modifier.height(10.dp))
                GlassPrimaryButton(
                    text = if (lang == AppLanguage.TR) "Araştır" else "Research",
                    icon = Icons.Default.AutoAwesome,
                    onClick = { executeSearch(input) },
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(12.dp))
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    RESEARCH_SUGGESTIONS.forEach { term ->
                        GlassPillChip(
                            label = term,
                            selected = activeQuery.equals(term, ignoreCase = true),
                            onClick = {
                                input = term
                                executeSearch(term)
                            }
                        )
                    }
                }
            }
        }

        if (loading) {
            item {
                Box(
                    modifier = Modifier.fillMaxWidth().padding(28.dp),
                    contentAlignment = Alignment.Center
                ) {
                    CircularProgressIndicator(color = SkyAccent)
                }
            }
        }

        if (!loading && activeQuery.isNotBlank()) {
            // Primary Wikipedia article
            wikiPrimary?.let { wp ->
                item {
                    GlassCard(
                        onClick = { onOpenWiki(wp.title, "Wikipedia · ${wp.lang.uppercase()}", wp.extract) }
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            GlassBadge(text = "WIKIPEDIA · ${wp.lang.uppercase()}", accent = SkyAccent)
                            wp.url?.let { u ->
                                Icon(
                                    imageVector = Icons.Default.OpenInBrowser,
                                    contentDescription = "Open link",
                                    tint = SkyAccent,
                                    modifier = Modifier
                                        .size(20.dp)
                                        .clickable { openExternalUrl(context, u) }
                                )
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                        Text(wp.title, style = MaterialTheme.typography.headlineMedium)
                        Spacer(Modifier.height(6.dp))
                        Text(wp.extract, style = MaterialTheme.typography.bodyLarge, maxLines = 6)
                    }
                }
            }

            if (matchedMonuments.isNotEmpty()) {
                item { Text(if (lang == AppLanguage.TR) "Anıtlar (${matchedMonuments.size})" else "Monuments (${matchedMonuments.size})", style = MaterialTheme.typography.titleLarge) }
                items(matchedMonuments) { m ->
                    GlassCard(onClick = { onOpenMonument(m.slug) }) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            GlassBadge(text = m.country, accent = SkyAccent)
                            GlassBadge(text = m.constructionDateText, accent = AmberAccent)
                        }
                        Spacer(Modifier.height(4.dp))
                        Text(m.localizedName(lang), style = MaterialTheme.typography.titleMedium)
                        Text(m.localizedDescription(lang), style = MaterialTheme.typography.bodySmall, maxLines = 2)
                    }
                }
            }

            if (matchedFigures.isNotEmpty()) {
                item { Text(if (lang == AppLanguage.TR) "Tarihi Figürler (${matchedFigures.size})" else "Historical Figures (${matchedFigures.size})", style = MaterialTheme.typography.titleLarge) }
                items(matchedFigures) { f ->
                    GlassCard(
                        onClick = {
                            onOpenWiki(
                                f.wikiTitle,
                                "${f.role} · ${f.civilization} (${formatYear(f.birthYear, lang)}–${formatYear(f.deathYear, lang, f.isLiving)})",
                                f.summary
                            )
                        }
                    ) {
                        GlassBadge(text = f.role, accent = AmberAccent)
                        Spacer(Modifier.height(4.dp))
                        Text(f.name, style = MaterialTheme.typography.titleMedium)
                        Text(f.summary, style = MaterialTheme.typography.bodySmall, maxLines = 2)
                    }
                }
            }

            if (matchedCivs.isNotEmpty()) {
                item { Text(if (lang == AppLanguage.TR) "Medeniyetler (${matchedCivs.size})" else "Civilizations (${matchedCivs.size})", style = MaterialTheme.typography.titleLarge) }
                items(matchedCivs) { c ->
                    GlassCard(
                        onClick = {
                            onOpenWiki(
                                c.wikiTitle,
                                "${c.region} · ${c.capital} (${formatYear(c.startYear, lang)}–${formatYear(c.endYear, lang)})",
                                c.summary
                            )
                        }
                    ) {
                        GlassBadge(text = c.region, accent = EmeraldAccent)
                        Spacer(Modifier.height(4.dp))
                        Text(c.name, style = MaterialTheme.typography.titleMedium)
                        Text(c.summary, style = MaterialTheme.typography.bodySmall, maxLines = 2)
                    }
                }
            }

            if (matchedDistricts.isNotEmpty()) {
                item { Text(if (lang == AppLanguage.TR) "İlçeler & Şehirler (${matchedDistricts.size})" else "Districts & Cities (${matchedDistricts.size})", style = MaterialTheme.typography.titleLarge) }
                items(matchedDistricts) { d ->
                    GlassCard(
                        onClick = { onOpenWiki(d.name, "${d.parent}, ${d.country}", "${d.name} in ${d.region}") }
                    ) {
                        Text(d.name, style = MaterialTheme.typography.titleMedium)
                        Text("${d.parent} · ${d.country} · ${d.kind}", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }

            if (wikiHits.isNotEmpty()) {
                item { Text("Wikipedia (${wikiHits.size})", style = MaterialTheme.typography.titleLarge) }
                items(wikiHits) { hit ->
                    GlassCard(
                        onClick = { onOpenWiki(hit.title, "Wikipedia · ${hit.lang.uppercase()}", hit.snippet) }
                    ) {
                        Text(hit.title, style = MaterialTheme.typography.titleMedium, color = SkyAccent)
                        Spacer(Modifier.height(2.dp))
                        Text(hit.snippet, style = MaterialTheme.typography.bodySmall, maxLines = 2)
                    }
                }
            }

            if (wikiPrimary == null && wikiHits.isEmpty() && matchedMonuments.isEmpty() && matchedFigures.isEmpty() && matchedCivs.isEmpty()) {
                item {
                    GlassPanel {
                        Text(
                            text = if (lang == AppLanguage.TR) "Sonuç bulunamadı veya bağlantı çevrimdışı."
                            else "No results found or offline.",
                            style = MaterialTheme.typography.bodyMedium.copy(color = TextMuted, fontSize = 13.sp)
                        )
                    }
                }
            }
        }

        item { Spacer(Modifier.height(16.dp)) }
    }
}
