package com.heritagear.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.Newspaper
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.data.Monument
import com.heritagear.app.data.formatCategoryLabel
import com.heritagear.app.data.uiStrings
import com.heritagear.app.ui.components.ArchivalPlateImage
import com.heritagear.app.ui.components.GlassBadge
import com.heritagear.app.ui.components.GlassCard
import com.heritagear.app.ui.components.GlassPanel
import com.heritagear.app.ui.components.GlassPillChip
import com.heritagear.app.ui.components.GlassPrimaryButton
import com.heritagear.app.ui.components.GlassSearchField
import com.heritagear.app.ui.components.GlassSecondaryButton
import com.heritagear.app.ui.components.InteractiveGlobe3D
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.CyanAccent
import com.heritagear.app.ui.theme.EmeraldAccent
import com.heritagear.app.ui.theme.GlassBorder
import com.heritagear.app.ui.theme.GlassFill
import com.heritagear.app.ui.theme.JetBrainsMono
import com.heritagear.app.ui.theme.RoseAccent
import com.heritagear.app.ui.theme.SkyAccent
import com.heritagear.app.ui.theme.TextMuted
import com.heritagear.app.ui.theme.TextPrimary
import com.heritagear.app.ui.theme.VioletAccent

private val QUICK_JUMP = listOf("İstanbul", "Roma", "Paris", "Kyoto", "Kahire", "New York", "Cusco", "Sidney")

private data class ModuleTile(
    val title: String,
    val meta: String,
    val icon: ImageVector,
    val tint: Color,
    val onClick: () -> Unit
)

@Composable
fun AtlasHomeScreen(
    repo: HeritageRepository,
    lang: AppLanguage,
    onOpenMonument: (String) -> Unit,
    onOpenMap: () -> Unit,
    onOpenDistricts: (String?) -> Unit,
    onOpenCameras: () -> Unit,
    onOpenResearch: (String?) -> Unit,
    onOpenFigures: () -> Unit,
    onOpenCivilizations: () -> Unit,
    onOpenTimeline: () -> Unit,
    onOpenSolarSystem: () -> Unit,
    onOpenMonitor: () -> Unit,
    onOpenQuests: () -> Unit,
    onOpenAssistant: () -> Unit,
    modifier: Modifier = Modifier
) {
    val t = uiStrings(lang)
    var query by remember { mutableStateOf("") }
    var selectedRegion by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf("") }

    val regions = remember(repo.locations) {
        repo.locations.map { it.macroRegion }.distinct().sorted()
    }
    val categories = remember(repo.locations) {
        repo.locations.map { it.category }.distinct().sorted()
    }
    val featured = remember(repo.locations) {
        repo.locations.filter { it.drawableName != null }.take(6)
    }
    val filtered = remember(repo.locations, query, selectedRegion, selectedCategory, lang) {
        val base = if (query.isBlank()) repo.locations else repo.searchMonuments(query, lang)
        base.filter { m ->
            (selectedRegion.isEmpty() || m.macroRegion == selectedRegion) &&
                (selectedCategory.isEmpty() || m.category == selectedCategory)
        }
    }

    val modules = remember(lang, repo) {
        listOf(
            ModuleTile(
                title = t.primeResearch,
                meta = if (lang == AppLanguage.TR) "Wiki + Arşiv" else "Wiki + Archive",
                icon = Icons.Default.AutoAwesome,
                tint = SkyAccent,
                onClick = { onOpenResearch(null) }
            ),
            ModuleTile(
                title = t.navFigures,
                meta = "${repo.figures.size}+",
                icon = Icons.Default.Groups,
                tint = AmberAccent,
                onClick = onOpenFigures
            ),
            ModuleTile(
                title = t.navCivs,
                meta = "${repo.civilizations.size}",
                icon = Icons.Default.AccountBalance,
                tint = EmeraldAccent,
                onClick = onOpenCivilizations
            ),
            ModuleTile(
                title = t.navTimeline,
                meta = if (lang == AppLanguage.TR) "17.000 yıl" else "17,000 yrs",
                icon = Icons.Default.Schedule,
                tint = VioletAccent,
                onClick = onOpenTimeline
            ),
            ModuleTile(
                title = t.navSolar,
                meta = if (lang == AppLanguage.TR) "3B Yörünge" else "3D Orrery",
                icon = Icons.Default.Public,
                tint = CyanAccent,
                onClick = onOpenSolarSystem
            ),
            ModuleTile(
                title = t.navMonitor,
                meta = if (lang == AppLanguage.TR) "Canlı RSS" else "Live RSS",
                icon = Icons.Default.Newspaper,
                tint = RoseAccent,
                onClick = onOpenMonitor
            )
        )
    }

    BoxWithConstraints(modifier = modifier.fillMaxSize()) {
        val isWide = maxWidth >= 760.dp
        val isMedium = maxWidth >= 560.dp
        val gridColumns = when {
            maxWidth >= 960.dp -> 3
            maxWidth >= 560.dp -> 2
            else -> 1
        }
        val moduleColumns = if (maxWidth >= 820.dp) 6 else if (maxWidth >= 480.dp) 3 else 2

        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .testTag("atlas_list"),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp)
        ) {
            // Responsive Frosted Glass Hero with 3D Interactive Globe
            item {
                GlassPanel(
                    modifier = Modifier
                        .fillMaxWidth()
                        .widthIn(max = 1200.dp)
                ) {
                    val heroCopy: @Composable () -> Unit = {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text(
                                text = t.heroKicker.uppercase(),
                                style = MaterialTheme.typography.labelMedium
                            )
                            Text(
                                text = t.heroTitle,
                                style = if (isWide) MaterialTheme.typography.displayLarge
                                else MaterialTheme.typography.headlineLarge
                            )
                            Text(
                                text = t.heroSubtitle,
                                style = MaterialTheme.typography.bodyLarge
                            )

                            GlassSearchField(
                                value = query,
                                onValueChange = { query = it },
                                placeholder = t.searchHint,
                                testTag = "atlas_search_input",
                                onSearch = {
                                    if (query.trim().length >= 2) onOpenResearch(query.trim())
                                },
                                trailingAction = {
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(14.dp))
                                            .background(Color(0xFFF8FAFC))
                                            .clickable {
                                                if (query.trim().length >= 2) onOpenResearch(query.trim())
                                                else onOpenDistricts(null)
                                            }
                                            .padding(horizontal = 14.dp, vertical = 8.dp)
                                    ) {
                                        Text(
                                            text = t.scan,
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = Color(0xFF0B1220)
                                        )
                                    }
                                }
                            )

                            Row(
                                modifier = Modifier.horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                GlassPrimaryButton(
                                    text = t.viewMap,
                                    icon = Icons.Default.Explore,
                                    onClick = onOpenMap,
                                    modifier = Modifier.testTag("open_map_cta")
                                )
                                GlassSecondaryButton(
                                    text = t.primeResearch,
                                    icon = Icons.Default.AutoAwesome,
                                    onClick = { onOpenResearch(query.takeIf { it.isNotBlank() }) },
                                    modifier = Modifier.testTag("open_research_cta")
                                )
                                GlassSecondaryButton(
                                    text = t.navQuests,
                                    icon = Icons.Default.Star,
                                    accent = AmberAccent,
                                    onClick = onOpenQuests
                                )
                            }

                            Row(
                                modifier = Modifier.horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = t.quickAccess,
                                    style = MaterialTheme.typography.bodySmall
                                )
                                QUICK_JUMP.forEach { city ->
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(10.dp))
                                            .background(GlassFill)
                                            .border(1.dp, GlassBorder, RoundedCornerShape(10.dp))
                                            .clickable { onOpenDistricts(city) }
                                            .padding(horizontal = 10.dp, vertical = 5.dp)
                                    ) {
                                        Text(
                                            text = city,
                                            style = MaterialTheme.typography.bodySmall.copy(color = TextPrimary)
                                        )
                                    }
                                }
                            }
                        }
                    }

                    val heroGlobe: @Composable (Modifier) -> Unit = { m ->
                        Column(
                            modifier = m,
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            InteractiveGlobe3D(
                                monuments = repo.locations,
                                modifier = Modifier.widthIn(max = if (isWide) 320.dp else 250.dp)
                            )
                            Text(
                                text = t.dragGlobeHint,
                                style = MaterialTheme.typography.labelSmall,
                                textAlign = TextAlign.Center
                            )
                        }
                    }

                    if (isWide) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(24.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(modifier = Modifier.weight(1.35f)) { heroCopy() }
                            heroGlobe(Modifier.weight(0.9f))
                        }
                    } else {
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(14.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            heroCopy()
                            heroGlobe(Modifier.fillMaxWidth())
                        }
                    }
                }
            }

            // Glass Telemetry Strip
            item {
                val stats = listOf(
                    Triple(t.curatedMonuments, "${repo.locations.size}", Icons.Default.Explore) to { onOpenMap() },
                    Triple(t.globalDistricts, "${repo.districts.size}", Icons.Default.LocationOn) to { onOpenDistricts(null) },
                    Triple(t.cameraStations, "${repo.cameras.size}", Icons.Default.CameraAlt) to { onOpenCameras() },
                    Triple(t.countries, "${repo.uniqueCountriesCount}", Icons.Default.Public) to { onOpenDistricts(null) }
                )
                val rows = stats.chunked(if (isMedium) 4 else 2)
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    rows.forEach { rowItems ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            rowItems.forEach { (item, action) ->
                                GlassCard(
                                    onClick = action,
                                    modifier = Modifier.weight(1f),
                                    contentPadding = PaddingValues(14.dp)
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Icon(
                                            imageVector = item.third,
                                            contentDescription = null,
                                            tint = SkyAccent,
                                            modifier = Modifier.size(16.dp)
                                        )
                                        Text(
                                            text = item.first,
                                            style = MaterialTheme.typography.bodySmall,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    Spacer(Modifier.height(6.dp))
                                    Text(
                                        text = item.second,
                                        fontFamily = JetBrainsMono,
                                        fontSize = 22.sp,
                                        fontWeight = FontWeight.Medium,
                                        color = TextPrimary
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Explore Archives & Tools Grid
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = t.exploreModules,
                            style = MaterialTheme.typography.headlineMedium
                        )
                        GlassBadge(
                            text = t.navAssistant,
                            accent = SkyAccent,
                            modifier = Modifier.clickable { onOpenAssistant() }
                        )
                    }
                    modules.chunked(moduleColumns).forEach { rowItems ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            rowItems.forEach { tile ->
                                GlassCard(
                                    onClick = tile.onClick,
                                    modifier = Modifier.weight(1f),
                                    contentPadding = PaddingValues(14.dp)
                                ) {
                                    Icon(
                                        imageVector = tile.icon,
                                        contentDescription = tile.title,
                                        tint = tile.tint,
                                        modifier = Modifier.size(22.dp)
                                    )
                                    Spacer(Modifier.height(10.dp))
                                    Text(
                                        text = tile.title,
                                        style = MaterialTheme.typography.titleMedium,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = tile.meta,
                                        style = MaterialTheme.typography.labelSmall
                                    )
                                }
                            }
                            repeat(moduleColumns - rowItems.size) {
                                Spacer(Modifier.weight(1f))
                            }
                        }
                    }
                }
            }

            // Featured Landmarks with real bundled photography
            if (query.isBlank() && selectedRegion.isEmpty() && selectedCategory.isEmpty()) {
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text(
                            text = t.featuredLandmarks,
                            style = MaterialTheme.typography.headlineMedium
                        )
                        featured.chunked(gridColumns).forEach { rowItems ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                rowItems.forEach { site ->
                                    MonumentCard(
                                        monument = site,
                                        lang = lang,
                                        ctaLabel = t.openDossier,
                                        showExcerpt = true,
                                        onClick = { onOpenMonument(site.slug) },
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                                repeat(gridColumns - rowItems.size) {
                                    Spacer(Modifier.weight(1f))
                                }
                            }
                        }
                    }
                }
            }

            // World Collection Header + Region / Category Filters
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Bottom
                    ) {
                        Column {
                            Text(
                                text = t.worldCollection,
                                style = MaterialTheme.typography.headlineMedium
                            )
                            Text(
                                text = "${filtered.size} / ${repo.locations.size}",
                                style = MaterialTheme.typography.labelSmall
                            )
                        }
                        if (selectedRegion.isNotEmpty() || selectedCategory.isNotEmpty() || query.isNotBlank()) {
                            GlassPillChip(
                                label = t.all,
                                selected = false,
                                onClick = {
                                    selectedRegion = ""
                                    selectedCategory = ""
                                    query = ""
                                }
                            )
                        }
                    }

                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        GlassPillChip(
                            label = t.all,
                            selected = selectedRegion.isEmpty(),
                            onClick = { selectedRegion = "" }
                        )
                        regions.forEach { r ->
                            GlassPillChip(
                                label = r,
                                selected = selectedRegion == r,
                                onClick = { selectedRegion = if (selectedRegion == r) "" else r }
                            )
                        }
                    }

                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        GlassPillChip(
                            label = t.allTypes,
                            selected = selectedCategory.isEmpty(),
                            onClick = { selectedCategory = "" }
                        )
                        categories.forEach { c ->
                            GlassPillChip(
                                label = formatCategoryLabel(c),
                                selected = selectedCategory == c,
                                onClick = { selectedCategory = if (selectedCategory == c) "" else c }
                            )
                        }
                    }
                }
            }

            if (filtered.isEmpty()) {
                item {
                    GlassPanel(modifier = Modifier.fillMaxWidth()) {
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Search,
                                contentDescription = null,
                                tint = TextMuted,
                                modifier = Modifier.size(32.dp)
                            )
                            Text(
                                text = if (lang == AppLanguage.TR) "“$query” arşivde bulunamadı. Wikipedia'da canlı arayın."
                                else "No curated monument matched “$query”. Search live Wikipedia.",
                                style = MaterialTheme.typography.bodyMedium,
                                textAlign = TextAlign.Center
                            )
                            GlassPrimaryButton(
                                text = t.primeResearch,
                                icon = Icons.Default.AutoAwesome,
                                onClick = { onOpenResearch(query.trim()) }
                            )
                        }
                    }
                }
            } else {
                val chunked = filtered.chunked(gridColumns)
                items(chunked.size) { rowIdx ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        chunked[rowIdx].forEach { site ->
                            MonumentCard(
                                monument = site,
                                lang = lang,
                                ctaLabel = t.openDossier,
                                showExcerpt = false,
                                onClick = { onOpenMonument(site.slug) },
                                modifier = Modifier.weight(1f)
                            )
                        }
                        repeat(gridColumns - chunked[rowIdx].size) {
                            Spacer(Modifier.weight(1f))
                        }
                    }
                }
            }

            item { Spacer(Modifier.height(16.dp)) }
        }
    }
}

@Composable
private fun MonumentCard(
    monument: Monument,
    lang: AppLanguage,
    ctaLabel: String,
    showExcerpt: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    GlassCard(
        onClick = onClick,
        modifier = modifier.testTag("monument_card_${monument.slug}"),
        contentPadding = PaddingValues(0.dp)
    ) {
        ArchivalPlateImage(
            drawableName = monument.drawableName,
            title = monument.localizedName(lang),
            city = "${monument.city}, ${monument.country}",
            accessionCode = monument.accessionCode,
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(16f / 10f)
        )
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "${monument.city}, ${monument.country}",
                    style = MaterialTheme.typography.labelSmall.copy(color = SkyAccent),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                Spacer(Modifier.width(6.dp))
                Text(
                    text = monument.constructionDateText,
                    style = MaterialTheme.typography.labelSmall,
                    maxLines = 1
                )
            }
            Text(
                text = monument.localizedName(lang),
                style = MaterialTheme.typography.titleMedium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            if (showExcerpt) {
                Text(
                    text = monument.localizedDescription(lang),
                    style = MaterialTheme.typography.bodySmall,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(Modifier.height(4.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = ctaLabel,
                        style = MaterialTheme.typography.labelLarge.copy(color = SkyAccent, fontSize = 12.sp)
                    )
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                        contentDescription = null,
                        tint = SkyAccent,
                        modifier = Modifier.size(14.dp)
                    )
                }
            }
        }
    }
}
