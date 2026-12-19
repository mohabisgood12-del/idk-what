package com.heritagear.app.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.data.formatYear
import com.heritagear.app.data.uiStrings
import com.heritagear.app.ui.components.GlassBadge
import com.heritagear.app.ui.components.GlassCard
import com.heritagear.app.ui.components.GlassPillChip
import com.heritagear.app.ui.components.GlassSearchField
import com.heritagear.app.ui.components.SubScreenHeader
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.EmeraldAccent
import com.heritagear.app.ui.theme.JetBrainsMono
import com.heritagear.app.ui.theme.SkyAccent

@Composable
fun FiguresScreen(
    repo: HeritageRepository,
    lang: AppLanguage,
    onOpenWiki: (String, String, String) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)
    val t = uiStrings(lang)
    var query by remember { mutableStateOf("") }
    var selectedRegion by remember { mutableStateOf("ALL") }
    var selectedRole by remember { mutableStateOf("ALL") }

    val regions = remember(repo.figures) { listOf("ALL") + repo.figures.map { it.region }.distinct() }
    val roles = remember(repo.figures) { listOf("ALL") + repo.figures.map { it.role }.distinct().sorted() }
    val items = remember(query, selectedRegion, selectedRole) {
        repo.searchFigures(query, selectedRegion, selectedRole)
    }

    Column(modifier = modifier.fillMaxSize()) {
        SubScreenHeader(
            title = if (lang == AppLanguage.TR) "Tarihi Figürler" else "Historical Figures",
            subtitle = "${items.size} / ${repo.figures.size}",
            onBack = onBack
        )

        LazyColumn(
            modifier = Modifier.weight(1f),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                GlassSearchField(
                    value = query,
                    onValueChange = { query = it },
                    placeholder = if (lang == AppLanguage.TR) "Figür, uygarlık veya alan ara…" else "Search figure, empire, or role…"
                )
            }
            item {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    regions.forEach { r ->
                        GlassPillChip(
                            label = if (r == "ALL") t.all else r,
                            selected = selectedRegion == r,
                            onClick = { selectedRegion = r }
                        )
                    }
                }
            }
            item {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    roles.forEach { r ->
                        GlassPillChip(
                            label = if (r == "ALL") t.allTypes else r,
                            selected = selectedRole == r,
                            onClick = { selectedRole = r }
                        )
                    }
                }
            }

            items(items, key = { it.id }) { fig ->
                val span = "${formatYear(fig.birthYear, lang)} – ${formatYear(fig.deathYear, lang, fig.isLiving)}"
                GlassCard(
                    onClick = { onOpenWiki(fig.wikiTitle, "${fig.role} · ${fig.civilization} ($span)", fig.summary) }
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        GlassBadge(text = fig.role, accent = AmberAccent)
                        Text(text = span, fontFamily = JetBrainsMono, fontSize = 11.sp, color = SkyAccent)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(text = fig.name, style = MaterialTheme.typography.titleMedium)
                    Text(text = "${fig.civilization} · ${fig.region}", style = MaterialTheme.typography.bodySmall)
                    Spacer(Modifier.height(4.dp))
                    Text(text = fig.summary, style = MaterialTheme.typography.bodyMedium)
                }
            }
            item { Spacer(Modifier.height(16.dp)) }
        }
    }
}

@Composable
fun CivilizationsScreen(
    repo: HeritageRepository,
    lang: AppLanguage,
    onOpenWiki: (String, String, String) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)
    val t = uiStrings(lang)
    var query by remember { mutableStateOf("") }
    var selectedRegion by remember { mutableStateOf("ALL") }

    val regions = remember(repo.civilizations) { listOf("ALL") + repo.civilizations.map { it.region }.distinct() }
    val items = remember(query, selectedRegion) { repo.searchCivilizations(query, selectedRegion) }

    Column(modifier = modifier.fillMaxSize()) {
        SubScreenHeader(
            title = if (lang == AppLanguage.TR) "Medeniyetler" else "Civilizations",
            subtitle = "${items.size} / ${repo.civilizations.size}",
            onBack = onBack
        )

        LazyColumn(
            modifier = Modifier.weight(1f),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                GlassSearchField(
                    value = query,
                    onValueChange = { query = it },
                    placeholder = if (lang == AppLanguage.TR) "Uygarlık veya başkent ara…" else "Search empire, kingdom, or capital…"
                )
            }
            item {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    regions.forEach { r ->
                        GlassPillChip(
                            label = if (r == "ALL") t.all else r,
                            selected = selectedRegion == r,
                            onClick = { selectedRegion = r }
                        )
                    }
                }
            }

            items(items, key = { it.id }) { civ ->
                val span = "${formatYear(civ.startYear, lang)} – ${formatYear(civ.endYear, lang)}"
                GlassCard(
                    onClick = { onOpenWiki(civ.wikiTitle, "${civ.region} · ${civ.capital} ($span)", civ.summary) }
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        GlassBadge(text = civ.region, accent = EmeraldAccent)
                        Text(text = span, fontFamily = JetBrainsMono, fontSize = 11.sp, color = SkyAccent)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(text = civ.name, style = MaterialTheme.typography.titleMedium)
                    Text(
                        text = if (lang == AppLanguage.TR) "Başkent: ${civ.capital}" else "Capital: ${civ.capital}",
                        style = MaterialTheme.typography.bodySmall
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(text = civ.summary, style = MaterialTheme.typography.bodyMedium)
                }
            }
            item { Spacer(Modifier.height(16.dp)) }
        }
    }
}
