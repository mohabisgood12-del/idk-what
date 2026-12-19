package com.heritagear.app.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Air
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material.icons.filled.Place
import androidx.compose.material.icons.filled.Thermostat
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material.icons.filled.WaterDrop
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.data.LiveWeather
import com.heritagear.app.data.formatCategoryLabel
import com.heritagear.app.data.formatYear
import com.heritagear.app.data.uiStrings
import com.heritagear.app.ui.components.ArchivalPlateImage
import com.heritagear.app.ui.components.ComparisonSlider
import com.heritagear.app.ui.components.DistrictModel3D
import com.heritagear.app.ui.components.GlassBadge
import com.heritagear.app.ui.components.GlassCard
import com.heritagear.app.ui.components.GlassPanel
import com.heritagear.app.ui.components.GlassPrimaryButton
import com.heritagear.app.ui.components.GlassSecondaryButton
import com.heritagear.app.ui.components.SubScreenHeader
import com.heritagear.app.ui.components.openExternalUrl
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.EmeraldAccent
import com.heritagear.app.ui.theme.JetBrainsMono
import com.heritagear.app.ui.theme.SkyAccent
import com.heritagear.app.ui.theme.TextPrimary
import java.util.Locale

@Composable
fun LocationDetailScreen(
    slug: String,
    repo: HeritageRepository,
    lang: AppLanguage,
    weather: LiveWeather?,
    onRequestWeather: (String, Double, Double) -> Unit,
    onMarkVisited: (String) -> Unit,
    onOpenAr: (String) -> Unit,
    onOpenMonument: (String) -> Unit,
    onOpenWiki: (String, String, String) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)
    val context = LocalContext.current
    val t = uiStrings(lang)
    val monument = remember(slug) { repo.findLocationBySlug(slug) }

    if (monument == null) {
        Column(modifier = modifier.fillMaxSize()) {
            SubScreenHeader(title = "HeritageAR", onBack = onBack)
            GlassPanel(modifier = Modifier.padding(16.dp)) {
                Text("Monument not found.", style = MaterialTheme.typography.bodyLarge)
            }
        }
        return
    }

    LaunchedEffect(monument.slug) {
        onMarkVisited(monument.slug)
        onRequestWeather(monument.slug, monument.latitude, monument.longitude)
    }

    val nearbyCams = remember(monument.id) {
        repo.nearbyCameras(monument.latitude, monument.longitude, maxDistanceKm = 150.0, limit = 5)
    }
    val related = remember(monument.id) { repo.relatedMonuments(monument, limit = 4) }

    Column(modifier = modifier.fillMaxSize()) {
        SubScreenHeader(
            title = monument.localizedName(lang),
            subtitle = "${monument.city}, ${monument.country}",
            onBack = onBack
        )

        BoxWithConstraints(modifier = Modifier.weight(1f)) {
            val isWide = maxWidth >= 780.dp

            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .testTag("location_detail_scroll"),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                item {
                    val heroImage: @Composable (Modifier) -> Unit = { m ->
                        ArchivalPlateImage(
                            drawableName = monument.drawableName,
                            title = monument.localizedName(lang),
                            city = monument.city,
                            accessionCode = monument.accessionCode,
                            modifier = m
                                .aspectRatio(16f / 10f)
                                .clip(RoundedCornerShape(24.dp))
                        )
                    }

                    val heroInfo: @Composable () -> Unit = {
                        GlassPanel {
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                GlassBadge(text = formatCategoryLabel(monument.category), accent = SkyAccent)
                                GlassBadge(text = monument.verificationStatus, accent = EmeraldAccent)
                                GlassBadge(text = monument.confidence, accent = AmberAccent)
                            }
                            Spacer(Modifier.height(10.dp))
                            Text(
                                text = monument.localizedName(lang),
                                style = MaterialTheme.typography.headlineLarge
                            )
                            Text(
                                text = "${monument.localizedPeriod(lang)} · ${monument.constructionDateText}",
                                style = MaterialTheme.typography.labelMedium
                            )
                            Spacer(Modifier.height(10.dp))
                            Text(
                                text = monument.localizedDescription(lang),
                                style = MaterialTheme.typography.bodyLarge
                            )
                            if (monument.localizedSignificance(lang).isNotBlank()) {
                                Spacer(Modifier.height(10.dp))
                                Text(
                                    text = monument.localizedSignificance(lang),
                                    style = MaterialTheme.typography.bodyMedium
                                )
                            }
                            Spacer(Modifier.height(12.dp))
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(Icons.Default.Place, contentDescription = null, tint = SkyAccent, modifier = Modifier.size(15.dp))
                                Text(
                                    text = String.format(Locale.US, "%.4f°, %.4f°", monument.latitude, monument.longitude),
                                    fontFamily = JetBrainsMono,
                                    fontSize = 11.sp,
                                    color = SkyAccent
                                )
                            }
                            Spacer(Modifier.height(14.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                GlassPrimaryButton(
                                    text = t.arMode,
                                    icon = Icons.Default.CameraAlt,
                                    onClick = { onOpenAr(monument.slug) },
                                    modifier = Modifier
                                        .weight(1f)
                                        .testTag("open_ar_button")
                                )
                                GlassSecondaryButton(
                                    text = "Wikipedia",
                                    icon = Icons.Default.OpenInBrowser,
                                    onClick = {
                                        onOpenWiki(
                                            monument.officialName,
                                            "${monument.city}, ${monument.country}",
                                            monument.localizedDescription(lang)
                                        )
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }

                    if (isWide) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(14.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            heroImage(Modifier.weight(1f))
                            Column(modifier = Modifier.weight(1.1f)) { heroInfo() }
                        }
                    } else {
                        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                            heroImage(Modifier.fillMaxWidth())
                            heroInfo()
                        }
                    }
                }

                // Live Weather Telemetry (Open-Meteo keyless)
                if (weather != null) {
                    item {
                        GlassCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text(text = t.liveWeather, style = MaterialTheme.typography.labelMedium)
                                    Text(text = weather.conditionLabel, style = MaterialTheme.typography.titleMedium)
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.Thermostat, contentDescription = null, tint = AmberAccent)
                                    Text(
                                        text = "${weather.temperatureC.toInt()}°C",
                                        fontFamily = JetBrainsMono,
                                        fontSize = 24.sp,
                                        color = TextPrimary
                                    )
                                }
                            }
                            Spacer(Modifier.height(10.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(14.dp)
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.Air, contentDescription = null, tint = SkyAccent, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text("${weather.windKmh.toInt()} km/h", style = MaterialTheme.typography.bodySmall)
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.WaterDrop, contentDescription = null, tint = SkyAccent, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text("${weather.humidityPct}%", style = MaterialTheme.typography.bodySmall)
                                }
                                Text(
                                    text = if (weather.isDay) "DAYLIGHT" else "NIGHT",
                                    fontFamily = JetBrainsMono,
                                    fontSize = 10.sp,
                                    color = if (weather.isDay) AmberAccent else SkyAccent
                                )
                            }
                        }
                    }
                }

                // 3D Architectural Massing Preview
                item {
                    GlassCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = if (lang == AppLanguage.TR) "3B Mimari Kütle İncelemesi" else "3D Architectural Massing",
                                style = MaterialTheme.typography.titleLarge
                            )
                            GlassBadge(text = formatCategoryLabel(monument.arPreset), accent = SkyAccent)
                        }
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = if (lang == AppLanguage.TR) "Modeli döndürmek için parmağınızla sürükleyin." else "Drag to orbit the architectural volume.",
                            style = MaterialTheme.typography.bodySmall
                        )
                        DistrictModel3D(
                            preset = monument.arPreset,
                            seedKey = monument.slug
                        )
                    }
                }

                // Before / After Comparison Slider
                if (monument.comparisons.isNotEmpty()) {
                    items(monument.comparisons.size) { i ->
                        ComparisonSlider(
                            item = monument.comparisons[i],
                            fallbackDrawable = monument.drawableName
                        )
                    }
                }

                // Chronological Timeline
                if (monument.timeline.isNotEmpty()) {
                    item {
                        Text(text = t.timeline, style = MaterialTheme.typography.headlineMedium)
                    }
                    items(monument.timeline.size) { i ->
                        val ev = monument.timeline[i]
                        GlassCard(
                            onClick = if (ev.sourceUrl != null) {
                                { openExternalUrl(context, ev.sourceUrl) }
                            } else null
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = formatYear(ev.startYear, lang),
                                    fontFamily = JetBrainsMono,
                                    fontSize = 12.sp,
                                    color = SkyAccent
                                )
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.Verified, contentDescription = null, tint = EmeraldAccent, modifier = Modifier.size(14.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text(ev.verificationStatus, style = MaterialTheme.typography.labelSmall.copy(color = EmeraldAccent))
                                }
                            }
                            Spacer(Modifier.height(4.dp))
                            Text(text = ev.title, style = MaterialTheme.typography.titleMedium)
                            Spacer(Modifier.height(4.dp))
                            Text(text = ev.description, style = MaterialTheme.typography.bodyMedium)
                            if (ev.sourceTitle != null) {
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    text = "Source: ${ev.sourceTitle}",
                                    style = MaterialTheme.typography.labelSmall.copy(color = SkyAccent)
                                )
                            }
                        }
                    }
                }

                // Visitor / Present Info
                monument.presentInfo?.let { p ->
                    item {
                        GlassCard {
                            Text(
                                text = if (lang == AppLanguage.TR) "Günümüz & Ziyaretçi Bilgisi" else "Present & Visitor Info",
                                style = MaterialTheme.typography.titleLarge
                            )
                            Spacer(Modifier.height(8.dp))
                            if (p.openingHours.isNotBlank()) Text("Hours: ${p.openingHours}", style = MaterialTheme.typography.bodyMedium)
                            if (p.restorationStatus.isNotBlank()) Text("Restoration: ${p.restorationStatus}", style = MaterialTheme.typography.bodyMedium)
                            if (p.accessibility.isNotBlank()) Text("Access: ${p.accessibility}", style = MaterialTheme.typography.bodyMedium)
                            if (p.visitorInfo.isNotBlank()) {
                                Spacer(Modifier.height(4.dp))
                                Text(p.visitorInfo, style = MaterialTheme.typography.bodySmall)
                            }
                            p.officialUrl?.let { url ->
                                Spacer(Modifier.height(10.dp))
                                GlassSecondaryButton(
                                    text = t.openOfficialPage,
                                    icon = Icons.Default.OpenInBrowser,
                                    onClick = { openExternalUrl(context, url) }
                                )
                            }
                        }
                    }
                }

                // Nearby Cameras
                if (nearbyCams.isNotEmpty()) {
                    item {
                        Text(text = t.nearbyCameras, style = MaterialTheme.typography.headlineMedium)
                    }
                    items(nearbyCams.size) { i ->
                        val (cam, dist) = nearbyCams[i]
                        GlassCard(onClick = { openExternalUrl(context, cam.viewerPageUrl) }) {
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
                                    text = String.format(Locale.US, "%.1f km", dist),
                                    accent = EmeraldAccent
                                )
                            }
                        }
                    }
                }

                // Related Sites
                if (related.isNotEmpty()) {
                    item {
                        Text(text = t.relatedSites, style = MaterialTheme.typography.headlineMedium)
                    }
                    item {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            related.take(2).forEach { rel ->
                                GlassCard(
                                    onClick = { onOpenMonument(rel.slug) },
                                    modifier = Modifier.weight(1f),
                                    contentPadding = PaddingValues(12.dp)
                                ) {
                                    Text(
                                        text = rel.localizedName(lang),
                                        style = MaterialTheme.typography.titleMedium,
                                        maxLines = 1
                                    )
                                    Text(
                                        text = "${rel.city}, ${rel.country}",
                                        style = MaterialTheme.typography.bodySmall,
                                        maxLines = 1
                                    )
                                }
                            }
                        }
                    }
                }

                item { Spacer(Modifier.height(20.dp)) }
            }
        }
    }
}
