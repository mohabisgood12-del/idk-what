package com.heritagear.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.heritagear.app.data.WikiArticle
import com.heritagear.app.ui.theme.ObsidianMid
import com.heritagear.app.ui.theme.SkyAccent
import com.heritagear.app.ui.theme.TextMuted
import com.heritagear.app.ui.theme.TextPrimary

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun WikiReaderSheet(
    title: String,
    subtitle: String,
    fallbackSummary: String,
    article: WikiArticle?,
    loading: Boolean,
    openLabel: String,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = ObsidianMid,
        contentColor = TextPrimary
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 32.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    GlassBadge(
                        text = article?.lang?.uppercase()?.let { "WIKIPEDIA · $it" } ?: "ARCHIVE DOSSIER",
                        accent = SkyAccent
                    )
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = article?.title ?: title,
                        style = MaterialTheme.typography.headlineMedium
                    )
                    if (subtitle.isNotBlank()) {
                        Spacer(Modifier.height(2.dp))
                        Text(text = subtitle, style = MaterialTheme.typography.bodySmall)
                    }
                }
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = TextMuted)
                }
            }

            Spacer(Modifier.height(14.dp))

            if (loading) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(120.dp),
                    contentAlignment = Alignment.Center
                ) {
                    CircularProgressIndicator(color = SkyAccent, modifier = Modifier.size(28.dp))
                }
            } else {
                article?.thumbnailUrl?.let { imgUrl ->
                    AsyncImage(
                        model = imgUrl,
                        contentDescription = article.title,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(190.dp)
                            .clip(RoundedCornerShape(18.dp))
                            .background(ObsidianMid)
                    )
                    Spacer(Modifier.height(14.dp))
                }
                Text(
                    text = article?.extract?.takeIf { it.isNotBlank() } ?: fallbackSummary,
                    style = MaterialTheme.typography.bodyLarge
                )
            }

            article?.url?.let { url ->
                Spacer(Modifier.height(18.dp))
                GlassPrimaryButton(
                    text = openLabel,
                    icon = Icons.Default.OpenInBrowser,
                    onClick = { openExternalUrl(context, url) },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    }
}
