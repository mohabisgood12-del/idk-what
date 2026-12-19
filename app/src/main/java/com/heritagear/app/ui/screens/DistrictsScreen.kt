package com.heritagear.app.ui.screens

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.DistrictPlace
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.data.LiveWeather
import com.heritagear.app.data.uiStrings
import com.heritagear.app.ui.components.DistrictModel3D
import com.heritagear.app.ui.components.GlassBadge
import com.heritagear.app.ui.components.GlassCard
import com.heritagear.app.ui.components.GlassPanel
import com.heritagear.app.ui.components.GlassPillChip
import com.heritagear.app.ui.components.GlassPrimaryButton
import com.heritagear.app.ui.components.GlassSearchField
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.EmeraldAccent
import com.heritagear.app.ui.theme.JetBrainsMono
import com.heritagear.app.ui.theme.SkyAccent
import java.util.Locale

@Composable
fun DistrictsScreen(
    initialQuery: String?,
    repo: HeritageRepository,
    lang: AppLanguage,
    weatherMap: Map<String, LiveWeather>,
    onRequestWeather: (String, Double, Double) -> Unit,
    onOpenMonument: (String) -> Unit,
    onOpenWiki: (String, String, String) -> Unit,
    modifier: Modifier = Modifier
) {
    val t = uiStrings(lang)
    var query by remember(initialQuery) { mutableStateOf(initialQuery.orEmpty()) }
    var selectedRegion by remember { mutableStateOf("ALL") }
    var selectedDistrict by remember { mutableStateOf<DistrictPlace?>(null) }

    val regions = remember(repo.districts) {
        listOf("ALL") + repo.districts.map { it.region }.distinct()
    }
    val filtered = remember(query, selectedRegion) {
        repo.searchDistricts(query, selectedRegion)
    }

    val active = selectedDistrict ?: filtered.firstOrNull()
    LaunchedEffect(active?.id) {
        active?.let { onRequestWeather(it.id, it.latitude, it.longitude) }
    }

    BoxWithConstraints(modifier = modifier.fillMaxSize().padding(16.dp)) {
        val isWide = maxWidth >= 820.dp

        val inspector: @Composable () -> Unit = {
            if (active != null) {
                val wx = weatherMap[active.id]
                val nearbyMons = remember(active.id) {
                    repo.nearbyMonuments(active.latitude, active.longitude, limit = 3)
                }
                GlassPanel(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            GlassBadge(text = active.region, accent = SkyAccent)
                            GlassBadge(text = active.kind.uppercase(), accent = AmberAccent)
                        }
                        if (wx != null) {
                            GlassBadge(text = "${wx.temperatureC.toInt()}°C · ${wx.conditionLabel}", accent = EmeraldAccent)
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(active.name, style = MaterialTheme.typography.headlineMedium)
                    Text(
                        text = String.format(Locale.US, "%s, %s · %.3f°, %.3f°", active.parent, active.country, active.latitude, active.longitude),
                        fontFamily = JetBrainsMono,
                        fontSize = 11.sp,
                        color = SkyAccent
                    )
                    Spacer(Modifier.height(8.dp))
                    DistrictModel3D(
                        preset = "district-grid",
                        seedKey = active.name,
                        modifier = Modifier.height(175.dp)
                    )
                    Spacer(Modifier.height(10.dp))
                    GlassPrimaryButton(
                        text = if (lang == AppLanguage.TR) "Wikipedia Dosyası" else "Wikipedia Dossier",
                        icon = Icons.Default.OpenInBrowser,
                        onClick = {
                            onOpenWiki(
                                active.name,
                                "${active.parent}, ${active.country}",
                                "${active.name} is located in ${active.parent}, ${active.country}."
                            )
                        },
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (nearbyMons.isNotEmpty()) {
                        Spacer(Modifier.height(12.dp))
                        Text(
                            text = if (lang == AppLanguage.TR) "En Yakın Anıtlar" else "Nearest Monuments",
                            style = MaterialTheme.typography.titleMedium
                        )
                        Spacer(Modifier.height(6.dp))
                        nearbyMons.forEach { (m, km) ->
                            GlassCard(
                                onClick = { onOpenMonument(m.slug) },
                                contentPadding = PaddingValues(10.dp),
                                modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(m.localizedName(lang), style = MaterialTheme.typography.labelLarge)
                                    Text(String.format(Locale.US, "%.0f km", km), fontFamily = JetBrainsMono, fontSize = 11.sp, color = SkyAccent)
                                }
                            }
                        }
                    }
                }
            }
        }

        val listPane: @Composable (Modifier) -> Unit = { m ->
            LazyColumn(
                modifier = m,
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                item {
                    GlassSearchField(
                        value = query,
                        onValueChange = { query = it },
                        placeholder = if (lang == AppLanguage.TR) "81 il ve 300+ ilçe ara…" else "Search 300+ cities & districts…"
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
                if (!isWide && active != null) {
                    item { inspector() }
                }
                items(filtered, key = { it.id }) { place ->
                    val isSel = active?.id == place.id
                    GlassCard(
                        onClick = { selectedDistrict = place },
                        borderColor = if (isSel) SkyAccent else com.heritagear.app.ui.theme.GlassBorder
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(place.name, style = MaterialTheme.typography.titleMedium)
                                Text("${place.parent} · ${place.country}", style = MaterialTheme.typography.bodySmall)
                            }
                            GlassBadge(
                                text = place.kind,
                                accent = if (isSel) AmberAccent else SkyAccent
                            )
                        }
                    }
                }
                item { Spacer(Modifier.height(16.dp)) }
            }
        }

        if (isWide) {
            Row(
                modifier = Modifier.fillMaxSize(),
                horizontalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                listPane(Modifier.weight(1f))
                Column(modifier = Modifier.weight(1.05f)) { inspector() }
            }
        } else {
            listPane(Modifier.fillMaxSize())
        }
    }
}
