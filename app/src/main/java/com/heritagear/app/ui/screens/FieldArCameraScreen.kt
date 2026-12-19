package com.heritagear.app.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.heritagear.app.R
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.ui.components.ArchivalPlateImage
import com.heritagear.app.ui.components.DistrictModel3D
import com.heritagear.app.ui.components.GlassBadge
import com.heritagear.app.ui.components.GlassPanel
import com.heritagear.app.ui.components.GlassPrimaryButton
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.JetBrainsMono
import com.heritagear.app.ui.theme.SkyAccent
import com.heritagear.app.ui.theme.TextPrimary
import java.util.Locale

@Composable
fun FieldArCameraScreen(
    slug: String,
    repo: HeritageRepository,
    lang: AppLanguage,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val monument = remember(slug) { repo.findLocationBySlug(slug) ?: repo.locations.firstOrNull() }

    var hasCameraPerm by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED
        )
    }
    val permLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasCameraPerm = granted
    }
    var overlayAlpha by remember { mutableFloatStateOf(0.55f) }

    Box(modifier = modifier.fillMaxSize().background(Color(0xFF050914))) {
        if (hasCameraPerm) {
            val previewView = remember { PreviewView(context) }
            AndroidView(
                factory = { previewView },
                modifier = Modifier.fillMaxSize()
            )
            DisposableEffect(lifecycleOwner) {
                val future = ProcessCameraProvider.getInstance(context)
                val listener = Runnable {
                    runCatching {
                        val provider = future.get()
                        val preview = Preview.Builder().build().also {
                            it.surfaceProvider = previewView.surfaceProvider
                        }
                        provider.unbindAll()
                        provider.bindToLifecycle(
                            lifecycleOwner,
                            CameraSelector.DEFAULT_BACK_CAMERA,
                            preview
                        )
                    }
                }
                future.addListener(listener, ContextCompat.getMainExecutor(context))
                onDispose {
                    runCatching { future.get().unbindAll() }
                }
            }
        } else if (monument != null) {
            ArchivalPlateImage(
                drawableName = monument.drawableName,
                title = monument.localizedName(lang),
                city = monument.city,
                accessionCode = monument.accessionCode,
                modifier = Modifier.fillMaxSize()
            )
        }

        // Historical AR reticle & 3D architectural overlay
        if (monument != null) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val cx = size.width / 2f
                val cy = size.height * 0.44f
                val r = minOf(size.width, size.height) * 0.24f
                drawCircle(
                    color = SkyAccent.copy(alpha = 0.45f),
                    radius = r,
                    center = Offset(cx, cy),
                    style = Stroke(width = 2f)
                )
                drawLine(SkyAccent.copy(alpha = 0.5f), Offset(cx - r - 18f, cy), Offset(cx - r + 14f, cy), 2f)
                drawLine(SkyAccent.copy(alpha = 0.5f), Offset(cx + r - 14f, cy), Offset(cx + r + 18f, cy), 2f)
                drawLine(SkyAccent.copy(alpha = 0.5f), Offset(cx, cy - r - 18f), Offset(cx, cy - r + 14f), 2f)
                drawLine(SkyAccent.copy(alpha = 0.5f), Offset(cx, cy + r - 14f), Offset(cx, cy + r + 18f), 2f)
            }

            Box(
                modifier = Modifier
                    .align(Alignment.Center)
                    .padding(horizontal = 36.dp)
                    .alpha(overlayAlpha)
            ) {
                DistrictModel3D(
                    preset = monument.arPreset,
                    seedKey = monument.slug,
                    modifier = Modifier.height(240.dp)
                )
            }
        }

        // Top HUD Header
        Row(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                GlassBadge(
                    text = if (hasCameraPerm) "FIELD AR · LIVE CAMERA" else "AR PREVIEW · ARCHIVAL",
                    accent = if (hasCameraPerm) SkyAccent else AmberAccent
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = monument?.localizedName(lang) ?: "HeritageAR",
                    style = MaterialTheme.typography.titleLarge,
                    color = TextPrimary
                )
            }
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(14.dp))
                    .background(Color(0xA60B1220))
                    .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(14.dp))
            ) {
                IconButton(onClick = onBack) {
                    Icon(Icons.Default.Close, contentDescription = stringResource(R.string.cd_back), tint = Color.White)
                }
            }
        }

        // Bottom Controls HUD
        GlassPanel(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .padding(16.dp),
            fillColor = Color(0xBF0B1220)
        ) {
            if (!hasCameraPerm) {
                Text(
                    text = stringResource(R.string.permission_camera_rationale),
                    style = MaterialTheme.typography.bodySmall,
                    textAlign = TextAlign.Center
                )
                Spacer(Modifier.height(10.dp))
                GlassPrimaryButton(
                    text = if (lang == AppLanguage.TR) "Canlı Kamerayı Aç" else "Enable Live Camera",
                    icon = Icons.Default.CameraAlt,
                    onClick = { permLauncher.launch(Manifest.permission.CAMERA) },
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(10.dp))
            }

            if (monument != null) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = String.format(Locale.US, "%.4f°, %.4f°", monument.latitude, monument.longitude),
                        fontFamily = JetBrainsMono,
                        fontSize = 11.sp,
                        color = SkyAccent
                    )
                    Text(
                        text = monument.constructionDateText,
                        fontFamily = JetBrainsMono,
                        fontSize = 11.sp,
                        color = AmberAccent
                    )
                }
                Spacer(Modifier.height(6.dp))
            }

            Text(
                text = if (lang == AppLanguage.TR) "3B Katman Şeffaflığı: ${(overlayAlpha * 100).toInt()}%"
                else "3D Overlay Opacity: ${(overlayAlpha * 100).toInt()}%",
                style = MaterialTheme.typography.bodySmall
            )
            Slider(
                value = overlayAlpha,
                onValueChange = { overlayAlpha = it },
                valueRange = 0.1f..1f,
                colors = SliderDefaults.colors(
                    thumbColor = SkyAccent,
                    activeTrackColor = SkyAccent
                )
            )
        }
    }
}
