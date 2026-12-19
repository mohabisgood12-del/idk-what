package com.heritagear.app.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import com.heritagear.app.R
import com.heritagear.app.data.Monument
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.IndigoGlow
import com.heritagear.app.ui.theme.SkyAccent
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

// Approximate continent center-points for crisp orthographic dot-matrix landmass rendering
private val LANDMASS_CLUSTERS = listOf(
    // Europe & Anatolia
    41.0 to 29.0, 39.9 to 32.8, 38.4 to 27.1, 41.9 to 12.5, 48.8 to 2.3, 51.5 to -0.1,
    52.5 to 13.4, 40.4 to -3.7, 37.9 to 23.7, 50.1 to 14.4, 59.3 to 18.0, 55.7 to 37.6,
    47.5 to 19.0, 45.4 to 12.3, 52.2 to 21.0, 60.1 to 24.9, 64.1 to -21.9,
    // MENA
    30.0 to 31.2, 31.7 to 35.2, 30.3 to 35.4, 33.3 to 44.4, 35.7 to 51.4, 24.7 to 46.7,
    25.2 to 55.3, 31.6 to -8.0, 36.8 to 10.2, 32.9 to 13.2, 29.6 to 52.5, 21.4 to 39.8,
    // Asia
    28.6 to 77.2, 27.2 to 78.0, 19.0 to 72.8, 13.0 to 80.2, 39.9 to 116.4, 31.2 to 121.5,
    35.7 to 139.7, 35.0 to 135.7, 37.5 to 127.0, 13.4 to 103.9, 13.7 to 100.5, 21.0 to 105.8,
    -6.2 to 106.8, 1.3 to 103.8, 39.7 to 66.9, 43.2 to 76.9, 55.0 to 82.9, 62.0 to 129.7,
    // Africa
    -1.3 to 36.8, 9.0 to 38.7, 14.7 to -17.4, 16.7 to -3.0, 6.5 to 3.4, -33.9 to 18.4,
    -20.3 to 30.9, -6.2 to 39.2, -18.9 to 47.5, 4.3 to 18.5, 15.6 to 32.5, -13.9 to 33.8,
    // Americas
    40.7 to -74.0, 38.9 to -77.0, 34.0 to -118.2, 47.6 to -122.3, 41.8 to -87.6, 45.5 to -73.6,
    49.3 to -123.1, 19.4 to -99.1, 20.7 to -88.6, 25.7 to -80.2, 23.1 to -82.4, 10.4 to -75.5,
    -13.2 to -72.5, -22.9 to -43.2, -23.5 to -46.6, -34.6 to -58.4, -33.4 to -70.6, -15.8 to -47.9,
    // Oceania
    -33.8 to 151.2, -37.8 to 144.9, -25.3 to 131.0, -31.9 to 115.8, -36.8 to 174.7, -41.3 to 174.8
)

@Composable
fun InteractiveGlobe3D(
    monuments: List<Monument>,
    modifier: Modifier = Modifier
) {
    val desc = stringResource(R.string.cd_globe)
    var userYaw by remember { mutableFloatStateOf(-0.52f) }
    var userPitch by remember { mutableFloatStateOf(0.42f) }

    val transition = rememberInfiniteTransition(label = "globe_spin")
    val autoSpin by transition.animateFloat(
        initialValue = 0f,
        targetValue = (2 * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 42000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "yaw"
    )

    Canvas(
        modifier = modifier
            .fillMaxWidth()
            .aspectRatio(1f)
            .semantics { contentDescription = desc }
            .pointerInput(Unit) {
                detectDragGestures { change, dragAmount ->
                    change.consume()
                    userYaw += dragAmount.x * 0.008f
                    userPitch = (userPitch + dragAmount.y * 0.006f).coerceIn(-1.15f, 1.15f)
                }
            }
    ) {
        val cx = size.width / 2f
        val cy = size.height / 2f
        val radius = minOf(size.width, size.height) * 0.42f
        val yaw = userYaw + autoSpin
        val cosP = cos(userPitch)
        val sinP = sin(userPitch)

        fun project(latDeg: Double, lngDeg: Double): Triple<Float, Float, Float> {
            val lat = Math.toRadians(latDeg)
            val lng = Math.toRadians(lngDeg) + yaw
            val x0 = (cos(lat) * sin(lng)).toFloat()
            val y0 = sin(lat).toFloat()
            val z0 = (cos(lat) * cos(lng)).toFloat()

            val y = y0 * cosP - z0 * sinP
            val z = y0 * sinP + z0 * cosP
            return Triple(cx + x0 * radius, cy - y * radius, z)
        }

        // Atmospheric halo
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(SkyAccent.copy(alpha = 0.28f), IndigoGlow.copy(alpha = 0.12f), Color.Transparent),
                center = Offset(cx, cy),
                radius = radius * 1.32f
            ),
            radius = radius * 1.32f,
            center = Offset(cx, cy)
        )

        // Core sphere shading
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xFF1D355C), Color(0xFF0E1B33), Color(0xFF060C18)),
                center = Offset(cx - radius * 0.30f, cy - radius * 0.32f),
                radius = radius * 1.25f
            ),
            radius = radius,
            center = Offset(cx, cy)
        )

        // Latitude rings
        for (lat in -60..60 step 30) {
            var prev: Offset? = null
            var prevZ = -1f
            for (lng in -180..180 step 10) {
                val (px, py, pz) = project(lat.toDouble(), lng.toDouble())
                val cur = Offset(px, py)
                if (prev != null && pz > 0f && prevZ > 0f) {
                    drawLine(
                        color = SkyAccent.copy(alpha = 0.18f),
                        start = prev,
                        end = cur,
                        strokeWidth = 1f
                    )
                }
                prev = cur
                prevZ = pz
            }
        }

        // Longitude meridians
        for (lng in -180 until 180 step 30) {
            var prev: Offset? = null
            var prevZ = -1f
            for (lat in -85..85 step 8) {
                val (px, py, pz) = project(lat.toDouble(), lng.toDouble())
                val cur = Offset(px, py)
                if (prev != null && pz > 0f && prevZ > 0f) {
                    drawLine(
                        color = SkyAccent.copy(alpha = 0.14f),
                        start = prev,
                        end = cur,
                        strokeWidth = 1f
                    )
                }
                prev = cur
                prevZ = pz
            }
        }

        // Landmass clusters (soft luminous dots)
        LANDMASS_CLUSTERS.forEach { (lat, lng) ->
            val (px, py, pz) = project(lat, lng)
            if (pz > 0f) {
                val alpha = 0.28f + pz * 0.42f
                drawCircle(
                    color = Color(0xFF93C5FD).copy(alpha = alpha),
                    radius = (4.5f + pz * 4f) * (radius / 150f),
                    center = Offset(px, py)
                )
            }
        }

        // Curated monument beacons
        monuments.forEach { m ->
            val (px, py, pz) = project(m.latitude, m.longitude)
            if (pz > 0.05f) {
                val highlight = m.drawableName != null
                val c = if (highlight) AmberAccent else SkyAccent
                drawCircle(
                    color = c.copy(alpha = (0.28f * pz)),
                    radius = (if (highlight) 10f else 6f) * (radius / 160f),
                    center = Offset(px, py)
                )
                drawCircle(
                    color = c.copy(alpha = 0.65f + pz * 0.35f),
                    radius = (if (highlight) 3.8f else 2.4f) * (radius / 160f),
                    center = Offset(px, py)
                )
            }
        }

        // Equatorial orbital ring
        drawArc(
            color = SkyAccent.copy(alpha = 0.35f),
            startAngle = 15f,
            sweepAngle = 150f,
            useCenter = false,
            topLeft = Offset(cx - radius * 1.18f, cy - radius * 0.32f),
            size = androidx.compose.ui.geometry.Size(radius * 2.36f, radius * 0.64f),
            style = Stroke(width = 1.6f)
        )

        // Crisp rim highlight
        drawCircle(
            color = Color(0x457DD3FC),
            radius = radius,
            center = Offset(cx, cy),
            style = Stroke(width = 1.5f)
        )
    }
}
