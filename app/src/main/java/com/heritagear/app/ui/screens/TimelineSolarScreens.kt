package com.heritagear.app.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.heritagear.app.R
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.data.formatYear
import com.heritagear.app.ui.components.GlassBadge
import com.heritagear.app.ui.components.GlassCard
import com.heritagear.app.ui.components.GlassPanel
import com.heritagear.app.ui.components.GlassPillChip
import com.heritagear.app.ui.components.GlassSecondaryButton
import com.heritagear.app.ui.components.SubScreenHeader
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.EmeraldAccent
import com.heritagear.app.ui.theme.GlassBorder
import com.heritagear.app.ui.theme.JetBrainsMono
import com.heritagear.app.ui.theme.SkyAccent
import com.heritagear.app.ui.theme.SpaceVoid
import com.heritagear.app.ui.theme.TextPrimary
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin
import kotlin.random.Random

@Composable
fun TimelineScreen(
    repo: HeritageRepository,
    lang: AppLanguage,
    onOpenWiki: (String, String, String) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)
    var selectedEpoch by remember { mutableStateOf(repo.epochs.first()) }

    val matchingCivs = remember(selectedEpoch) {
        repo.civilizations.filter { it.startYear <= selectedEpoch.endYear && it.endYear >= selectedEpoch.startYear }.take(24)
    }
    val matchingFigs = remember(selectedEpoch) {
        repo.figures.filter { it.birthYear <= selectedEpoch.endYear && it.deathYear >= selectedEpoch.startYear }.take(24)
    }

    Column(modifier = modifier.fillMaxSize()) {
        SubScreenHeader(
            title = if (lang == AppLanguage.TR) "17.000 Yıllık Zaman Çizelgesi" else "17,000-Year Timeline",
            subtitle = "${formatYear(selectedEpoch.startYear, lang)} – ${formatYear(selectedEpoch.endYear, lang)}",
            onBack = onBack
        )

        LazyColumn(
            modifier = Modifier.weight(1f),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    repo.epochs.forEach { ep ->
                        GlassPillChip(
                            label = ep.label(lang),
                            selected = selectedEpoch.id == ep.id,
                            onClick = { selectedEpoch = ep }
                        )
                    }
                }
            }

            item {
                val accent = remember(selectedEpoch.colorHex) {
                    Color(android.graphics.Color.parseColor(selectedEpoch.colorHex))
                }
                GlassPanel {
                    GlassBadge(
                        text = "${formatYear(selectedEpoch.startYear, lang)} – ${formatYear(selectedEpoch.endYear, lang)}",
                        accent = accent
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(selectedEpoch.label(lang), style = MaterialTheme.typography.headlineMedium)
                    Spacer(Modifier.height(6.dp))
                    Text(selectedEpoch.summary(lang), style = MaterialTheme.typography.bodyLarge)
                }
            }

            item {
                Text(
                    text = if (lang == AppLanguage.TR) "Bu Dönemdeki Medeniyetler (${matchingCivs.size})" else "Civilizations (${matchingCivs.size})",
                    style = MaterialTheme.typography.titleLarge
                )
            }
            items(matchingCivs, key = { it.id }) { civ ->
                GlassCard(
                    onClick = { onOpenWiki(civ.wikiTitle, "${civ.region} · ${civ.capital}", civ.summary) }
                ) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(civ.name, style = MaterialTheme.typography.titleMedium)
                        Text(
                            text = "${formatYear(civ.startYear, lang)}–${formatYear(civ.endYear, lang)}",
                            fontFamily = JetBrainsMono,
                            fontSize = 10.sp,
                            color = EmeraldAccent
                        )
                    }
                    Text(civ.summary, style = MaterialTheme.typography.bodySmall, maxLines = 2)
                }
            }

            item {
                Text(
                    text = if (lang == AppLanguage.TR) "Bu Dönemdeki Figürler (${matchingFigs.size})" else "Figures (${matchingFigs.size})",
                    style = MaterialTheme.typography.titleLarge
                )
            }
            items(matchingFigs, key = { it.id }) { fig ->
                GlassCard(
                    onClick = { onOpenWiki(fig.wikiTitle, "${fig.role} · ${fig.civilization}", fig.summary) }
                ) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(fig.name, style = MaterialTheme.typography.titleMedium)
                        Text(
                            text = "${formatYear(fig.birthYear, lang)}–${formatYear(fig.deathYear, lang, fig.isLiving)}",
                            fontFamily = JetBrainsMono,
                            fontSize = 10.sp,
                            color = AmberAccent
                        )
                    }
                    Text(fig.summary, style = MaterialTheme.typography.bodySmall, maxLines = 2)
                }
            }
            item { Spacer(Modifier.height(16.dp)) }
        }
    }
}

@Composable
fun SolarSystemScreen(
    repo: HeritageRepository,
    lang: AppLanguage,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)
    val orreryDesc = stringResource(R.string.cd_solar_system)
    var selected by remember { mutableStateOf(repo.planets[2]) } // Earth
    var paused by remember { mutableStateOf(false) }

    val transition = rememberInfiniteTransition(label = "orrery")
    val animAngle by transition.animateFloat(
        initialValue = 0f,
        targetValue = (2 * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 28000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "angle"
    )
    var frozenAngle by remember { mutableStateOf(0f) }
    val timeAngle = if (paused) frozenAngle else animAngle

    val stars = remember {
        val rng = Random(42)
        List(140) { Triple(rng.nextFloat(), rng.nextFloat(), 0.4f + rng.nextFloat() * 0.6f) }
    }

    Column(modifier = modifier.fillMaxSize()) {
        SubScreenHeader(
            title = if (lang == AppLanguage.TR) "3B Güneş Sistemi" else "3D Solar System",
            subtitle = if (lang == AppLanguage.TR) "Gezegen seçmek için dokunun" else "Tap any planet to inspect",
            onBack = onBack,
            trailing = {
                GlassSecondaryButton(
                    text = if (paused) "Play" else "Pause",
                    icon = if (paused) Icons.Default.PlayArrow else Icons.Default.Pause,
                    onClick = {
                        if (!paused) frozenAngle = animAngle
                        paused = !paused
                    }
                )
            }
        )

        BoxWithConstraints(modifier = Modifier.weight(1f).padding(16.dp)) {
            val isWide = maxWidth >= 760.dp

            val orreryBox: @Composable (Modifier) -> Unit = { m ->
                Box(
                    modifier = m
                        .clip(RoundedCornerShape(26.dp))
                        .background(SpaceVoid)
                        .border(1.dp, GlassBorder, RoundedCornerShape(26.dp))
                ) {
                    Canvas(
                        modifier = Modifier
                            .fillMaxSize()
                            .semantics { contentDescription = orreryDesc }
                            .pointerInput(timeAngle) {
                                detectTapGestures { tap ->
                                    val cx = size.width / 2f
                                    val cy = size.height / 2f
                                    val maxR = minOf(size.width, size.height) * 0.45f
                                    repo.planets.forEachIndexed { idx, p ->
                                        val ang = timeAngle * p.speed + idx * 0.9f
                                        val rx = maxR * p.orbit
                                        val ry = rx * 0.56f
                                        val px = cx + cos(ang) * rx
                                        val py = cy + sin(ang) * ry
                                        if (hypot(tap.x - px, tap.y - py) < 38f) {
                                            selected = p
                                        }
                                    }
                                }
                            }
                    ) {
                        val cx = size.width / 2f
                        val cy = size.height / 2f
                        val maxR = minOf(size.width, size.height) * 0.45f

                        // Starfield
                        stars.forEach { (sx, sy, br) ->
                            drawCircle(
                                color = Color.White.copy(alpha = br * 0.7f),
                                radius = br * 2f,
                                center = Offset(sx * size.width, sy * size.height)
                            )
                        }

                        // Orbit ellipses
                        repo.planets.forEach { p ->
                            val rx = maxR * p.orbit
                            val ry = rx * 0.56f
                            drawOval(
                                color = if (p.id == selected.id) SkyAccent.copy(alpha = 0.65f) else Color(0x38334155),
                                topLeft = Offset(cx - rx, cy - ry),
                                size = Size(rx * 2, ry * 2),
                                style = Stroke(width = if (p.id == selected.id) 2.2f else 1.2f)
                            )
                        }

                        // Sun glow & sphere
                        drawCircle(
                            brush = Brush.radialGradient(
                                colors = listOf(Color(0xFFFDE047), Color(0x66FB923C), Color.Transparent),
                                center = Offset(cx, cy),
                                radius = maxR * 0.24f
                            ),
                            radius = maxR * 0.24f,
                            center = Offset(cx, cy)
                        )
                        drawCircle(Color(0xFFFDE047), radius = maxR * 0.085f, center = Offset(cx, cy))

                        // Planets
                        repo.planets.forEachIndexed { idx, p ->
                            val ang = timeAngle * p.speed + idx * 0.9f
                            val rx = maxR * p.orbit
                            val ry = rx * 0.56f
                            val px = cx + cos(ang) * rx
                            val py = cy + sin(ang) * ry
                            val pr = p.radius * 16f
                            val color = Color(p.colorLong)

                            if (p.id == selected.id) {
                                drawCircle(color.copy(alpha = 0.30f), radius = pr * 1.9f, center = Offset(px, py))
                            }
                            if (p.hasRing) {
                                drawOval(
                                    color = Color(0xBBFEF08A),
                                    topLeft = Offset(px - pr * 1.85f, py - pr * 0.55f),
                                    size = Size(pr * 3.7f, pr * 1.1f),
                                    style = Stroke(width = 3f)
                                )
                            }
                            drawCircle(color = color, radius = pr, center = Offset(px, py))
                        }
                    }
                }
            }

            val telemetryCard: @Composable () -> Unit = {
                GlassPanel(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        repo.planets.forEach { p ->
                            GlassPillChip(
                                label = p.name(lang),
                                selected = p.id == selected.id,
                                onClick = { selected = p }
                            )
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    Text(selected.name(lang), style = MaterialTheme.typography.headlineMedium, color = TextPrimary)
                    Spacer(Modifier.height(4.dp))
                    Text(selected.fact(lang), style = MaterialTheme.typography.bodyLarge)
                    Spacer(Modifier.height(12.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column {
                            Text("DISTANCE", style = MaterialTheme.typography.labelSmall)
                            Text(selected.distanceAu, fontFamily = JetBrainsMono, fontSize = 13.sp, color = SkyAccent)
                        }
                        Column {
                            Text("PERIOD", style = MaterialTheme.typography.labelSmall)
                            Text(selected.orbitalPeriod, fontFamily = JetBrainsMono, fontSize = 13.sp, color = AmberAccent)
                        }
                        Column {
                            Text("DIAMETER", style = MaterialTheme.typography.labelSmall)
                            Text(selected.diameterKm, fontFamily = JetBrainsMono, fontSize = 13.sp, color = TextPrimary)
                        }
                        Column {
                            Text("MOONS", style = MaterialTheme.typography.labelSmall)
                            Text(selected.moons, fontFamily = JetBrainsMono, fontSize = 13.sp, color = EmeraldAccent)
                        }
                    }
                }
            }

            if (isWide) {
                Row(
                    modifier = Modifier.fillMaxSize(),
                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    orreryBox(Modifier.weight(1.4f).fillMaxSize())
                    Column(modifier = Modifier.weight(0.9f)) { telemetryCard() }
                }
            } else {
                Column(
                    modifier = Modifier.fillMaxSize(),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    orreryBox(Modifier.weight(1f).fillMaxWidth())
                    telemetryCard()
                }
            }
        }
    }
}
