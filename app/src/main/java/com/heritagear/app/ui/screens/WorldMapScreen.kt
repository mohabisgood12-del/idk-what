package com.heritagear.app.ui.screens

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.LocationManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.RestartAlt
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.data.Monument
import com.heritagear.app.data.uiStrings
import com.heritagear.app.ui.components.GlassBadge
import com.heritagear.app.ui.components.GlassPanel
import com.heritagear.app.ui.components.GlassPillChip
import com.heritagear.app.ui.components.GlassPrimaryButton
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.EmeraldAccent
import com.heritagear.app.ui.theme.GlassBorder
import com.heritagear.app.ui.theme.GlassFillStrong
import com.heritagear.app.ui.theme.JetBrainsMono
import com.heritagear.app.ui.theme.SkyAccent
import com.heritagear.app.ui.theme.TextMuted
import com.heritagear.app.ui.theme.TextPrimary
import java.util.Locale

@SuppressLint("MissingPermission")
@Composable
fun WorldMapScreen(
    repo: HeritageRepository,
    lang: AppLanguage,
    onOpenMonument: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val t = uiStrings(lang)
    var showCameras by remember { mutableStateOf(true) }
    var selectedRegion by remember { mutableStateOf("") }
    var selectedMonument by remember { mutableStateOf<Monument?>(repo.locations.firstOrNull()) }
    var userLocation by remember { mutableStateOf<Pair<Double, Double>?>(null) }

    var zoom by remember { mutableFloatStateOf(1.1f) }
    var panX by remember { mutableFloatStateOf(0f) }
    var panY by remember { mutableFloatStateOf(0f) }

    val regions = remember(repo.locations) {
        repo.locations.map { it.macroRegion }.distinct().sorted()
    }
    val visibleMonuments = remember(repo.locations, selectedRegion) {
        repo.locations.filter { selectedRegion.isEmpty() || it.macroRegion == selectedRegion }
    }

    val locLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val ok = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (ok) {
            val lm = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
            val loc = lm.getLastKnownLocation(LocationManager.GPS_PROVIDER)
                ?: lm.getLastKnownLocation(LocationManager.NETWORK_PROVIDER)
            if (loc != null) {
                userLocation = loc.latitude to loc.longitude
                val nearest = repo.nearbyMonuments(loc.latitude, loc.longitude, limit = 1).firstOrNull()?.first
                if (nearest != null) selectedMonument = nearest
            }
        }
    }

    BoxWithConstraints(modifier = modifier.fillMaxSize().padding(16.dp)) {
        val isWide = maxWidth >= 780.dp

        val mapCanvas: @Composable (Modifier) -> Unit = { m ->
            Box(
                modifier = m
                    .clip(RoundedCornerShape(26.dp))
                    .background(Color(0xFF071020))
                    .border(1.dp, GlassBorder, RoundedCornerShape(26.dp))
            ) {
                Canvas(
                    modifier = Modifier
                        .fillMaxSize()
                        .pointerInput(Unit) {
                            detectTransformGestures { _, pan, z, _ ->
                                zoom = (zoom * z).coerceIn(1f, 6f)
                                panX = (panX + pan.x).coerceIn(-size.width * zoom, size.width * zoom)
                                panY = (panY + pan.y).coerceIn(-size.height * zoom, size.height * zoom)
                            }
                        }
                        .pointerInput(visibleMonuments, zoom, panX, panY) {
                            detectTapGestures { tap ->
                                val w = size.width.toFloat()
                                val h = size.height.toFloat()
                                var best: Monument? = null
                                var bestDist = 42f
                                visibleMonuments.forEach { mon ->
                                    val px = ((mon.longitude + 180.0) / 360.0 * w * zoom + panX + w * (1 - zoom) / 2f).toFloat()
                                    val py = ((90.0 - mon.latitude) / 180.0 * h * zoom + panY + h * (1 - zoom) / 2f).toFloat()
                                    val d = kotlin.math.hypot(tap.x - px, tap.y - py)
                                    if (d < bestDist) {
                                        bestDist = d
                                        best = mon
                                    }
                                }
                                if (best != null) selectedMonument = best
                            }
                        }
                ) {
                    val w = size.width
                    val h = size.height
                    fun toScreen(lat: Double, lng: Double): Offset {
                        val px = ((lng + 180.0) / 360.0 * w * zoom + panX + w * (1 - zoom) / 2f).toFloat()
                        val py = ((90.0 - lat) / 180.0 * h * zoom + panY + h * (1 - zoom) / 2f).toFloat()
                        return Offset(px, py)
                    }

                    // Graticule grid
                    for (lng in -180..180 step 30) {
                        val p1 = toScreen(85.0, lng.toDouble())
                        val p2 = toScreen(-85.0, lng.toDouble())
                        drawLine(Color(0x1E38BDF8), p1, p2, 1f)
                    }
                    for (lat in -60..60 step 30) {
                        val p1 = toScreen(lat.toDouble(), -180.0)
                        val p2 = toScreen(lat.toDouble(), 180.0)
                        drawLine(Color(0x1E38BDF8), p1, p2, 1f)
                    }

                    // Soft geographic density backdrop from all 301 districts
                    repo.districts.forEach { d ->
                        val p = toScreen(d.latitude, d.longitude)
                        drawCircle(Color(0x2864748B), radius = (5f + zoom * 2f), center = p)
                    }

                    // Camera pins
                    if (showCameras) {
                        repo.cameras.forEach { c ->
                            val p = toScreen(c.latitude, c.longitude)
                            drawCircle(EmeraldAccent.copy(alpha = 0.55f), radius = 4f, center = p)
                        }
                    }

                    // Monument pins
                    visibleMonuments.forEach { mon ->
                        val p = toScreen(mon.latitude, mon.longitude)
                        val isSel = mon.id == selectedMonument?.id
                        val pinColor = if (mon.drawableName != null) AmberAccent else SkyAccent
                        if (isSel) {
                            drawCircle(pinColor.copy(alpha = 0.30f), radius = 18f, center = p)
                        }
                        drawCircle(
                            color = pinColor,
                            radius = if (isSel) 8.5f else 5.5f,
                            center = p
                        )
                        if (isSel) {
                            drawCircle(Color.White, radius = 3.2f, center = p)
                        }
                    }

                    // User GPS marker
                    userLocation?.let { (lat, lng) ->
                        val p = toScreen(lat, lng)
                        drawCircle(SkyAccent.copy(alpha = 0.35f), radius = 16f, center = p)
                        drawCircle(Color.White, radius = 6f, center = p)
                    }
                }

                // Map Controls overlay
                Column(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(12.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(GlassFillStrong)
                        .border(1.dp, GlassBorder, RoundedCornerShape(16.dp))
                ) {
                    IconButton(onClick = { zoom = (zoom * 1.3f).coerceAtMost(6f) }) {
                        Icon(Icons.Default.Add, contentDescription = "Zoom in", tint = TextPrimary)
                    }
                    IconButton(onClick = { zoom = (zoom / 1.3f).coerceAtLeast(1f) }) {
                        Icon(Icons.Default.Remove, contentDescription = "Zoom out", tint = TextPrimary)
                    }
                    IconButton(onClick = { zoom = 1.1f; panX = 0f; panY = 0f }) {
                        Icon(Icons.Default.RestartAlt, contentDescription = "Reset map", tint = TextPrimary)
                    }
                    IconButton(onClick = {
                        val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                        if (granted) {
                            val lm = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
                            val loc = lm.getLastKnownLocation(LocationManager.GPS_PROVIDER)
                                ?: lm.getLastKnownLocation(LocationManager.NETWORK_PROVIDER)
                            if (loc != null) {
                                userLocation = loc.latitude to loc.longitude
                                selectedMonument = repo.nearbyMonuments(loc.latitude, loc.longitude, limit = 1).firstOrNull()?.first
                            }
                        } else {
                            locLauncher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
                        }
                    }) {
                        Icon(Icons.Default.MyLocation, contentDescription = "Locate me", tint = SkyAccent)
                    }
                }

                // Legend overlay
                Row(
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(12.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(0xB80B1220))
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("● Monuments (${visibleMonuments.size})", fontSize = 10.sp, color = AmberAccent, fontWeight = FontWeight.Medium)
                    if (showCameras) {
                        Text("● Cameras (${repo.cameras.size})", fontSize = 10.sp, color = EmeraldAccent, fontWeight = FontWeight.Medium)
                    }
                }
            }
        }

        val inspectorPanel: @Composable () -> Unit = {
            val mon = selectedMonument
            GlassPanel(modifier = Modifier.fillMaxWidth()) {
                if (mon != null) {
                    val distKm = userLocation?.let { (lat, lng) ->
                        HeritageRepository.haversineKm(lat, lng, mon.latitude, mon.longitude)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        GlassBadge(text = mon.country, accent = SkyAccent)
                        GlassBadge(text = mon.constructionDateText, accent = AmberAccent)
                        if (distKm != null) {
                            GlassBadge(text = String.format(Locale.US, "%.0f km", distKm), accent = EmeraldAccent)
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(mon.localizedName(lang), style = MaterialTheme.typography.headlineMedium)
                    Text(
                        text = String.format(Locale.US, "%s · %.3f°, %.3f°", mon.city, mon.latitude, mon.longitude),
                        fontFamily = JetBrainsMono,
                        fontSize = 11.sp,
                        color = TextMuted
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(mon.localizedDescription(lang), style = MaterialTheme.typography.bodyMedium, maxLines = 4)
                    Spacer(Modifier.height(12.dp))
                    GlassPrimaryButton(
                        text = t.openDossier,
                        onClick = { onOpenMonument(mon.slug) },
                        modifier = Modifier.fillMaxWidth()
                    )
                } else {
                    Text(
                        text = if (lang == AppLanguage.TR) "Harita üzerinden bir anıt noktasına dokunun." else "Tap any monument beacon on the map.",
                        style = MaterialTheme.typography.bodyMedium
                    )
                }
            }
        }

        Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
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
                GlassPillChip(
                    label = if (lang == AppLanguage.TR) "Kameralar" else "Cameras",
                    selected = showCameras,
                    onClick = { showCameras = !showCameras }
                )
            }

            if (isWide) {
                Row(
                    modifier = Modifier.weight(1f).fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    mapCanvas(Modifier.weight(1.5f).fillMaxHeight())
                    Box(modifier = Modifier.weight(0.9f)) { inspectorPanel() }
                }
            } else {
                mapCanvas(Modifier.weight(1f).fillMaxWidth())
                inspectorPanel()
            }
        }
    }
}
