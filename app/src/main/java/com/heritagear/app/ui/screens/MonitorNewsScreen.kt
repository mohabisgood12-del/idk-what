package com.heritagear.app.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.BookmarkBorder
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.NewsArticle
import com.heritagear.app.data.uiStrings
import com.heritagear.app.ui.components.GlassBadge
import com.heritagear.app.ui.components.GlassCard
import com.heritagear.app.ui.components.GlassPanel
import com.heritagear.app.ui.components.GlassPillChip
import com.heritagear.app.ui.components.GlassSearchField
import com.heritagear.app.ui.components.GlassSecondaryButton
import com.heritagear.app.ui.components.SubScreenHeader
import com.heritagear.app.ui.components.openExternalUrl
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.EmeraldAccent
import com.heritagear.app.ui.theme.SkyAccent
import com.heritagear.app.ui.theme.TextMuted

private val NEWS_REGIONS = listOf("ALL", "Global", "Europe", "MENA", "Asia", "Americas", "Africa")

@Composable
fun MonitorNewsScreen(
    lang: AppLanguage,
    news: List<NewsArticle>,
    loading: Boolean,
    savedIds: Set<String>,
    onRefresh: (Boolean) -> Unit,
    onToggleSave: (String) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)
    val context = LocalContext.current
    val t = uiStrings(lang)
    var region by remember { mutableStateOf("ALL") }
    var query by remember { mutableStateOf("") }
    var savedOnly by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        if (news.isEmpty()) onRefresh(false)
    }

    val visible = remember(news, region, query, savedOnly, savedIds) {
        news.filter { item ->
            val matchSaved = !savedOnly || savedIds.contains(item.id)
            val matchRegion = region == "ALL" || item.region == region
            val matchQ = query.isBlank() ||
                "${item.title} ${item.summary} ${item.source}".contains(query, ignoreCase = true)
            matchSaved && matchRegion && matchQ
        }
    }

    Column(modifier = modifier.fillMaxSize()) {
        SubScreenHeader(
            title = if (lang == AppLanguage.TR) "Küresel Haber Akışı" else "Global News Desk",
            subtitle = "BBC World · Al Jazeera · DW World",
            onBack = onBack,
            trailing = {
                GlassSecondaryButton(
                    text = t.refresh,
                    icon = Icons.Default.Refresh,
                    onClick = { onRefresh(true) }
                )
            }
        )

        LazyColumn(
            modifier = Modifier.weight(1f),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                GlassSearchField(
                    value = query,
                    onValueChange = { query = it },
                    placeholder = if (lang == AppLanguage.TR) "Başlık ara…" else "Search headlines…"
                )
            }
            item {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    NEWS_REGIONS.forEach { r ->
                        GlassPillChip(
                            label = if (r == "ALL") t.all else r,
                            selected = region == r && !savedOnly,
                            onClick = {
                                savedOnly = false
                                region = r
                            }
                        )
                    }
                    GlassPillChip(
                        label = "${t.saved} (${savedIds.size})",
                        selected = savedOnly,
                        onClick = { savedOnly = !savedOnly }
                    )
                }
            }

            if (loading && news.isEmpty()) {
                item {
                    Box(modifier = Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = SkyAccent)
                    }
                }
            } else if (visible.isEmpty()) {
                item {
                    GlassPanel {
                        Text(
                            text = if (news.isEmpty()) {
                                if (lang == AppLanguage.TR) "Canlı RSS akışına ulaşılamadı. Bağlantınızı kontrol edip Yenile'ye dokunun."
                                else "Unable to reach live RSS feeds right now. Check connectivity and tap Refresh."
                            } else {
                                if (lang == AppLanguage.TR) "Bu filtrede haber bulunamadı." else "No stories match this filter."
                            },
                            style = MaterialTheme.typography.bodyMedium.copy(color = TextMuted)
                        )
                    }
                }
            } else {
                items(visible, key = { it.id }) { item ->
                    val isSaved = savedIds.contains(item.id)
                    GlassCard(onClick = { openExternalUrl(context, item.link) }) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                GlassBadge(text = item.source, accent = EmeraldAccent)
                                GlassBadge(text = item.region, accent = SkyAccent)
                            }
                            IconButton(onClick = { onToggleSave(item.id) }) {
                                Icon(
                                    imageVector = if (isSaved) Icons.Default.Bookmark else Icons.Default.BookmarkBorder,
                                    contentDescription = "Save article",
                                    tint = if (isSaved) AmberAccent else TextMuted
                                )
                            }
                        }
                        Spacer(Modifier.height(4.dp))
                        Text(item.title, style = MaterialTheme.typography.titleMedium)
                        if (item.summary.isNotBlank()) {
                            Spacer(Modifier.height(4.dp))
                            Text(item.summary, style = MaterialTheme.typography.bodySmall, maxLines = 3)
                        }
                        Spacer(Modifier.height(6.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.OpenInBrowser, contentDescription = null, tint = SkyAccent)
                            Text(
                                text = " ${item.publishedAt.take(22)}",
                                style = MaterialTheme.typography.labelSmall
                            )
                        }
                    }
                }
            }
            item { Spacer(Modifier.height(16.dp)) }
        }
    }
}
