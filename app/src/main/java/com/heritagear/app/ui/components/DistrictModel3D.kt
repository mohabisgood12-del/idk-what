package com.heritagear.app.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.heritagear.app.R
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.IndigoGlow
import com.heritagear.app.ui.theme.SkyAccent
import kotlin.math.cos
import kotlin.math.sin

private data class Vec3(val x: Float, val y: Float, val z: Float)

private data class BoxSpec(val cx: Float, val cz: Float, val w: Float, val d: Float, val h: Float, val color: Color)

@Composable
fun DistrictModel3D(
    preset: String,
    seedKey: String = preset,
    modifier: Modifier = Modifier
) {
    val desc = stringResource(R.string.cd_district_3d)
    var yaw by remember { mutableFloatStateOf(0.68f) }
    var pitch by remember { mutableFloatStateOf(0.46f) }

    val boxes = remember(preset, seedKey) {
        when (preset) {
            "imperial-mosque", "domed-basilica" -> listOf(
                BoxSpec(0f, 0f, 2.2f, 2.2f, 0.9f, Color(0xFF1E3A5F)),
                BoxSpec(0f, 0f, 1.3f, 1.3f, 1.65f, SkyAccent.copy(alpha = 0.65f)),
                BoxSpec(0f, 0f, 0.85f, 0.85f, 2.05f, AmberAccent.copy(alpha = 0.78f)),
                BoxSpec(-1.2f, -1.2f, 0.16f, 0.16f, 2.55f, Color(0xFF93C5FD)),
                BoxSpec(1.2f, -1.2f, 0.16f, 0.16f, 2.55f, Color(0xFF93C5FD)),
                BoxSpec(-1.2f, 1.2f, 0.16f, 0.16f, 2.55f, Color(0xFF93C5FD)),
                BoxSpec(1.2f, 1.2f, 0.16f, 0.16f, 2.55f, Color(0xFF93C5FD))
            )
            "cylindrical-tower" -> listOf(
                BoxSpec(0f, 0f, 1.4f, 1.4f, 0.5f, Color(0xFF1E293B)),
                BoxSpec(0f, 0f, 0.78f, 0.78f, 2.25f, SkyAccent.copy(alpha = 0.68f)),
                BoxSpec(0f, 0f, 0.55f, 0.55f, 2.85f, AmberAccent.copy(alpha = 0.85f)),
                BoxSpec(-1.1f, 0.6f, 0.7f, 0.7f, 0.75f, Color(0xFF334155)),
                BoxSpec(1.1f, -0.5f, 0.7f, 0.6f, 0.9f, Color(0xFF334155))
            )
            "classical-facade", "colonnade-cistern" -> listOf(
                BoxSpec(0f, 0f, 2.8f, 1.8f, 0.35f, Color(0xFF1E293B)),
                BoxSpec(-1.0f, 0.6f, 0.22f, 0.22f, 1.45f, AmberAccent.copy(alpha = 0.8f)),
                BoxSpec(-0.33f, 0.6f, 0.22f, 0.22f, 1.45f, AmberAccent.copy(alpha = 0.8f)),
                BoxSpec(0.33f, 0.6f, 0.22f, 0.22f, 1.45f, AmberAccent.copy(alpha = 0.8f)),
                BoxSpec(1.0f, 0.6f, 0.22f, 0.22f, 1.45f, AmberAccent.copy(alpha = 0.8f)),
                BoxSpec(0f, 0.6f, 2.6f, 0.4f, 1.75f, SkyAccent.copy(alpha = 0.6f)),
                BoxSpec(0f, -0.35f, 2.3f, 1.1f, 1.35f, Color(0xFF28466E))
            )
            else -> {
                // Deterministic city district skyline generated from place name hash
                val h = seedKey.hashCode().let { if (it < 0) -it else it }
                buildList {
                    for (gx in -1..1) {
                        for (gz in -1..1) {
                            val v = ((h + gx * 37 + gz * 91) and 0xFF) / 255f
                            val isCenter = gx == 0 && gz == 0
                            add(
                                BoxSpec(
                                    cx = gx * 0.98f,
                                    cz = gz * 0.98f,
                                    w = 0.70f,
                                    d = 0.70f,
                                    h = if (isCenter) 1.75f else 0.45f + v * 1.15f,
                                    color = if (isCenter) AmberAccent.copy(alpha = 0.75f)
                                    else SkyAccent.copy(alpha = 0.35f + v * 0.35f)
                                )
                            )
                        }
                    }
                }
            }
        }
    }

    Canvas(
        modifier = modifier
            .fillMaxWidth()
            .height(220.dp)
            .semantics { contentDescription = desc }
            .pointerInput(Unit) {
                detectDragGestures { change, dragAmount ->
                    change.consume()
                    yaw += dragAmount.x * 0.01f
                    pitch = (pitch + dragAmount.y * 0.006f).coerceIn(0.18f, 1.05f)
                }
            }
    ) {
        val cx = size.width / 2f
        val cy = size.height * 0.68f
        val scale = minOf(size.width, size.height) * 0.24f
        val cosY = cos(yaw)
        val sinY = sin(yaw)
        val cosP = cos(pitch)
        val sinP = sin(pitch)

        fun project(v: Vec3): Offset {
            val rx = v.x * cosY - v.z * sinY
            val rz = v.x * sinY + v.z * cosY
            val ry = v.y * cosP - rz * sinP
            return Offset(cx + rx * scale, cy - ry * scale)
        }

        // Base coordinate grid
        for (i in -2..2) {
            drawLine(
                color = SkyAccent.copy(alpha = 0.14f),
                start = project(Vec3(i.toFloat(), 0f, -2f)),
                end = project(Vec3(i.toFloat(), 0f, 2f)),
                strokeWidth = 1f
            )
            drawLine(
                color = IndigoGlow.copy(alpha = 0.14f),
                start = project(Vec3(-2f, 0f, i.toFloat())),
                end = project(Vec3(2f, 0f, i.toFloat())),
                strokeWidth = 1f
            )
        }

        // Sort boxes back-to-front by rotated center Z
        val sorted = boxes.sortedByDescending { b -> b.cx * sinY + b.cz * cosY }

        sorted.forEach { b ->
            val hw = b.w / 2f
            val hd = b.d / 2f
            val pts = listOf(
                Vec3(b.cx - hw, 0f, b.cz - hd),
                Vec3(b.cx + hw, 0f, b.cz - hd),
                Vec3(b.cx + hw, 0f, b.cz + hd),
                Vec3(b.cx - hw, 0f, b.cz + hd),
                Vec3(b.cx - hw, b.h, b.cz - hd),
                Vec3(b.cx + hw, b.h, b.cz - hd),
                Vec3(b.cx + hw, b.h, b.cz + hd),
                Vec3(b.cx - hw, b.h, b.cz + hd)
            ).map(::project)

            fun drawQuad(a: Int, bb: Int, c: Int, d: Int, fill: Color) {
                val path = Path().apply {
                    moveTo(pts[a].x, pts[a].y)
                    lineTo(pts[bb].x, pts[bb].y)
                    lineTo(pts[c].x, pts[c].y)
                    lineTo(pts[d].x, pts[d].y)
                    close()
                }
                drawPath(path, color = fill)
                drawPath(path, color = Color(0x55FFFFFF), style = Stroke(width = 1f))
            }

            drawQuad(0, 1, 5, 4, b.color.copy(alpha = b.color.alpha * 0.55f))
            drawQuad(1, 2, 6, 5, b.color.copy(alpha = b.color.alpha * 0.72f))
            drawQuad(2, 3, 7, 6, b.color.copy(alpha = b.color.alpha * 0.62f))
            drawQuad(3, 0, 4, 7, b.color.copy(alpha = b.color.alpha * 0.48f))
            drawQuad(4, 5, 6, 7, b.color.copy(alpha = minOf(1f, b.color.alpha + 0.16f)))
        }
    }
}
