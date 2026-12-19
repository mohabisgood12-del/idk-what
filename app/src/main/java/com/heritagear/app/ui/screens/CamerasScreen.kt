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
import androidx.compose.material.icons.filled.CameraAlt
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.CameraStation
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.data.LiveWeather
import com.heritagear.app.data.formatCategoryLabel
import com.heritagear.app.data.uiStrings
import com.heritagear.app.ui.components.GlassBadge
import com.heritagear.app.ui.components.GlassCard
import com.heritagear.app.ui.components.GlassPanel
import com.heritagear.app.ui.components.GlassPillChip
import com.heritagear.app.ui.components.GlassPrimaryButton
import com.heritagear.app.ui.components.GlassSearchField
import com.heritagear.app.ui.components.GlassSecondaryButton
import com.heritagear.app.ui.components.openExternalUrl
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.EmeraldAccent
import com.heritagear.app.ui.theme.GlassBorder
import com.heritagear.app.ui.theme.JetBrainsMono
import com.heritagear.app.ui.theme.SkyAccent
import java.util.Locale

@Composable
fun CamerasScreen(
    repo: HeritageRepository,
    lang: AppLanguage,
    weatherMap: Map<String, LiveWeather>,
    onRequestWeather: (String, Double, Double) -> Unit,
    onOpenAr: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val t = uiStrings(lang)
    var query by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf("ALL") }
    var selectedCam by remember { mutableStateOf<CameraStation?>(repo.cameras.firstOrNull()) }

    val categories = remember(repo.cameras) {
        listOf("ALL") + repo.cameras.map { it.category }.distinct().sorted()
    }
    val filtered = remember(query, selectedCategory) {
        repo.searchCameras(query).filter { selectedCategory == "ALL" || it.category == selectedCategory }
    }

    val active = selectedCam ?: filtered.firstOrNull()
    LaunchedEffect(active?.id) {
        active?.let { onRequestWeather(it.id, it.latitude, it.longitude) }
    }

    BoxWithConstraints(modifier = modifier.fillMaxSize().padding(16.dp)) {
        val isWide = maxWidth >= 820.dp

        val detailCard: @Composable () -> Unit = {
            if (active != null) {
                val wx = weatherMap[active.id]
                val nearestMonument = remember(active.id) {
                    repo.nearbyMonuments(active.latitude, active.longitude, limit = 1).firstOrNull()?.first
                }
                GlassPanel(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            GlassBadge(text = active.authorizationState, accent = EmeraldAccent)
                            GlassBadge(text = active.lastKnownStatus, accent = SkyAccent)
                        }
                        if (wx != null) {
                            GlassBadge(text = "${wx.temperatureC.toInt()}°C · ${wx.conditionLabel}", accent = AmberAccent)
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    Text(active.name, style = MaterialTheme.typography.headlineMedium)
                    Text(
                        text = "${active.publisher} · ${formatCategoryLabel(active.category)}",
                        style = MaterialTheme.typography.bodySmall
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(active.coverage, style = MaterialTheme.typography.bodyMedium)
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = String.format(Locale.US, "%.4f°, %.4f°", active.latitude, active.longitude),
                        fontFamily = JetBrainsMono,
                        fontSize = 11.sp,
                        color = SkyAccent
                    )
                    Spacer(Modifier.height(14.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        GlassPrimaryButton(
                            text = t.openOfficialPage,
                            icon = Icons.Default.OpenInBrowser,
                            onClick = { openExternalUrl(context, active.viewerPageUrl) },
                            modifier = Modifier.weight(1.2f)
                        )
                        if (nearestMonument != null) {
                            GlassSecondaryButton(
                                text = t.arMode,
                                icon = Icons.Default.CameraAlt,
                                onClick = { onOpenAr(nearestMonument.slug) },
                                modifier = Modifier.weight(0.8f)
                            )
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
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(
                            text = if (lang == AppLanguage.TR) "Küresel Kamera İstasyonları" else "Global Camera Stations",
                            style = MaterialTheme.typography.headlineLarge
                        )
                        Text(
                            text = "${filtered.size} / ${repo.cameras.size} ${t.cameraStations}",
                            style = MaterialTheme.typography.labelSmall
                        )
                    }
                }
                item {
                    GlassSearchField(
                        value = query,
                        onValueChange = { query = it },
                        placeholder = if (lang == AppLanguage.TR) "Şehir, anıt veya yayıncı ara…" else "Search city, landmark, or publisher…"
                    )
                }
                item {
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        categories.forEach { cat ->
                            GlassPillChip(
                                label = if (cat == "ALL") t.all else formatCategoryLabel(cat),
                                selected = selectedCategory == cat,
                                onClick = { selectedCategory = cat }
                            )
                        }
                    }
                }
                if (!isWide && active != null) {
                    item { detailCard() }
                }
                items(filtered, key = { it.id }) { cam ->
                    val isSel = active?.id == cam.id
                    GlassCard(
                        onClick = { selectedCam = cam },
                        borderColor = if (isSel) SkyAccent else GlassBorder
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(cam.name, style = MaterialTheme.typography.titleMedium)
                                Text(cam.publisher, style = MaterialTheme.typography.bodySmall)
                            }
                            GlassBadge(
                                text = cam.lastKnownStatus,
                                accent = if (isSel) AmberAccent else EmeraldAccent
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
                Column(modifier = Modifier.weight(1.05f)) { detailCard() }
            }
        } else {
            listPane(Modifier.fillMaxSize())
        }
    }
}
