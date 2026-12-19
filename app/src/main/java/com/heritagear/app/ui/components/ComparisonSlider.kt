package com.heritagear.app.ui.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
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
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CompareArrows
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.heritagear.app.data.ComparisonItem
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.JetBrainsMono
import com.heritagear.app.ui.theme.SkyAccent
import com.heritagear.app.ui.theme.TextPrimary
import com.heritagear.app.ui.theme.TextSecondary
import kotlin.math.roundToInt

@Composable
fun ComparisonSlider(
    item: ComparisonItem,
    fallbackDrawable: String?,
    modifier: Modifier = Modifier
) {
    val resId = HeritageRepository.drawableResFor(item.drawableName ?: fallbackDrawable)
    var split by remember { mutableFloatStateOf(0.5f) }
    val sepiaMatrix = remember {
        ColorMatrix(
            floatArrayOf(
                0.393f, 0.769f, 0.189f, 0f, 12f,
                0.349f, 0.686f, 0.168f, 0f, 6f,
                0.272f, 0.534f, 0.131f, 0f, -8f,
                0f, 0f, 0f, 1f, 0f
            )
        )
    }

    GlassCard(modifier = modifier.fillMaxWidth()) {
        Text(text = item.title, style = MaterialTheme.typography.titleMedium)
        Spacer(Modifier.height(4.dp))
        Text(text = item.viewpointNote, style = MaterialTheme.typography.bodySmall)
        Spacer(Modifier.height(12.dp))

        if (resId != null) {
            BoxWithConstraints(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(210.dp)
                    .clip(RoundedCornerShape(18.dp))
                    .pointerInput(Unit) {
                        detectHorizontalDragGestures { change, dragAmount ->
                            change.consume()
                            split = (split + dragAmount / size.width.toFloat()).coerceIn(0.08f, 0.92f)
                        }
                    }
            ) {
                val widthPx = constraints.maxWidth.toFloat()
                val fullWidth = maxWidth

                // Present-day full layer
                Image(
                    painter = painterResource(id = resId),
                    contentDescription = item.currentLabel,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )

                // Archival sepia clipped left layer
                Box(
                    modifier = Modifier
                        .fillMaxHeight()
                        .fillMaxWidth(split)
                        .clip(RectangleShape)
                ) {
                    Image(
                        painter = painterResource(id = resId),
                        contentDescription = item.historicalLabel,
                        contentScale = ContentScale.Crop,
                        colorFilter = ColorFilter.colorMatrix(sepiaMatrix),
                        modifier = Modifier
                            .fillMaxHeight()
                            .width(fullWidth)
                    )
                }

                // Vertical handle divider
                Box(
                    modifier = Modifier
                        .offset { IntOffset((widthPx * split).roundToInt() - 1, 0) }
                        .fillMaxHeight()
                        .width(2.dp)
                        .background(Color.White)
                )
                Box(
                    modifier = Modifier
                        .align(Alignment.CenterStart)
                        .offset { IntOffset((widthPx * split).roundToInt() - 18.dp.roundToPx(), 0) }
                        .size(36.dp)
                        .graphicsLayer { shadowElevation = 8f }
                        .clip(CircleShape)
                        .background(Color(0xE60B1220))
                        .border(1.5.dp, Color.White, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.CompareArrows,
                        contentDescription = null,
                        tint = Color.White,
                        modifier = Modifier.size(18.dp)
                    )
                }

                // Labels
                GlassBadge(
                    text = item.historicalYear,
                    accent = AmberAccent,
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(10.dp)
                )
                GlassBadge(
                    text = item.currentYear,
                    accent = SkyAccent,
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(10.dp)
                )
            }
            Spacer(Modifier.height(12.dp))
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "${item.historicalLabel} · ${item.historicalYear}",
                    fontFamily = JetBrainsMono,
                    fontSize = 10.sp,
                    color = AmberAccent
                )
                Spacer(Modifier.height(2.dp))
                Text(text = item.historicalDetail, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "${item.currentLabel} · ${item.currentYear}",
                    fontFamily = JetBrainsMono,
                    fontSize = 10.sp,
                    color = SkyAccent
                )
                Spacer(Modifier.height(2.dp))
                Text(text = item.currentDetail, style = MaterialTheme.typography.bodySmall, color = TextPrimary)
            }
        }
    }
}
