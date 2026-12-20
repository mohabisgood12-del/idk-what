package com.heritagear.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Radar
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.heritagear.app.data.uiStrings
import com.heritagear.app.ui.MainViewModel
import com.heritagear.app.ui.components.GlassAtmosphereBackground
import com.heritagear.app.ui.components.WikiReaderSheet
import com.heritagear.app.ui.screens.AssistantScreen
import com.heritagear.app.ui.screens.AtlasHomeScreen
import com.heritagear.app.ui.screens.CamerasScreen
import com.heritagear.app.ui.screens.CivilizationsScreen
import com.heritagear.app.ui.screens.DistrictsScreen
import com.heritagear.app.ui.screens.FieldArCameraScreen
import com.heritagear.app.ui.screens.FiguresScreen
import com.heritagear.app.ui.screens.LocationDetailScreen
import com.heritagear.app.ui.screens.MonitorNewsScreen
import com.heritagear.app.ui.screens.ProfileScreen
import com.heritagear.app.ui.screens.QuestsQuizzesScreen
import com.heritagear.app.ui.screens.ResearchScreen
import com.heritagear.app.ui.screens.SolarSystemScreen
import com.heritagear.app.ui.screens.TimelineScreen
import com.heritagear.app.ui.screens.WorldMapScreen
import com.heritagear.app.ui.theme.GlassBorder
import com.heritagear.app.ui.theme.GlassNavFill
import com.heritagear.app.ui.theme.HeritageARTheme
import com.heritagear.app.ui.theme.SkyAccent
import com.heritagear.app.ui.theme.TextMuted
import com.heritagear.app.ui.theme.TextPrimary
import java.net.URLDecoder
import java.net.URLEncoder

private object Routes {
    const val ATLAS = "atlas"
    const val RESEARCH = "research?q={q}"
    const val MAP = "map"
    const val DISTRICTS = "districts?q={q}"
    const val CAMERAS = "cameras"
    const val PROFILE = "profile"
    const val FIGURES = "figures"
    const val CIVS = "civilizations"
    const val TIMELINE = "timeline"
    const val SOLAR = "solar"
    const val MONITOR = "monitor"
    const val QUESTS = "quests"
    const val ASSISTANT = "assistant"
    const val LOCATION = "location/{slug}"
    const val AR = "ar/{slug}"

    fun research(q: String? = null) = if (q.isNullOrBlank()) "research" else "research?q=${URLEncoder.encode(q, "UTF-8")}"
    fun districts(q: String? = null) = if (q.isNullOrBlank()) "districts" else "districts?q=${URLEncoder.encode(q, "UTF-8")}"
    fun location(slug: String) = "location/$slug"
    fun ar(slug: String) = "ar/$slug"
}

private data class TopNavItem(
    val route: String,
    val basePrefix: String,
    val label: String,
    val icon: ImageVector
)

class MainActivity : ComponentActivity() {
    private val viewModel: MainViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            HeritageARTheme {
                HeritageApp(viewModel = viewModel)
            }
        }
    }
}

@Composable
private fun HeritageApp(viewModel: MainViewModel) {
    val progress by viewModel.progress.collectAsState()
    val wikiModal by viewModel.wikiModal.collectAsState()
    val news by viewModel.news.collectAsState()
    val newsLoading by viewModel.newsLoading.collectAsState()
    val weatherMap by viewModel.weatherMap.collectAsState()
    val authSession by viewModel.authSession.collectAsState()
    val authBusy by viewModel.authBusy.collectAsState()
    val authMessage by viewModel.authMessage.collectAsState()
    val syncing by viewModel.syncing.collectAsState()
    val lastSyncedAt by viewModel.lastSyncedAt.collectAsState()

    val lang = progress.language
    val t = uiStrings(lang)
    val navController = rememberNavController()
    val backStack by navController.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route ?: Routes.ATLAS

    val isFullScreenOverlay = currentRoute.startsWith("ar/")

    val navItems = listOf(
        TopNavItem(Routes.ATLAS, "atlas", t.navAtlas, Icons.Default.Explore),
        TopNavItem("research", "research", t.navResearch, Icons.Default.Search),
        TopNavItem(Routes.MAP, "map", t.navMap, Icons.Default.Map),
        TopNavItem("districts", "districts", t.navDistricts, Icons.Default.Radar),
        TopNavItem(Routes.CAMERAS, "cameras", t.navCameras, Icons.Default.CameraAlt),
        TopNavItem(Routes.PROFILE, "profile", t.navProfile, Icons.Default.Person)
    )

    fun navigateTop(route: String) {
        navController.navigate(route) {
            popUpTo(navController.graph.findStartDestination().id) { saveState = true }
            launchSingleTop = true
            restoreState = true
        }
    }

    val layoutDir = if (lang.isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr

    CompositionLocalProvider(LocalLayoutDirection provides layoutDir) {
        GlassAtmosphereBackground {
            BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
                // Automatically switch to side NavigationRail on tablets, foldables, and landscape/desktop windows
                val useRail = maxWidth >= 600.dp

                val contentNavHost: @Composable (Modifier) -> Unit = { m ->
                    NavHost(
                        navController = navController,
                        startDestination = Routes.ATLAS,
                        modifier = m
                    ) {
                        composable(Routes.ATLAS) {
                            AtlasHomeScreen(
                                repo = viewModel.repo,
                                lang = lang,
                                onOpenMonument = { navController.navigate(Routes.location(it)) },
                                onOpenMap = { navigateTop(Routes.MAP) },
                                onOpenDistricts = { q -> navigateTop(Routes.districts(q)) },
                                onOpenCameras = { navigateTop(Routes.CAMERAS) },
                                onOpenResearch = { q -> navigateTop(Routes.research(q)) },
                                onOpenFigures = { navController.navigate(Routes.FIGURES) },
                                onOpenCivilizations = { navController.navigate(Routes.CIVS) },
                                onOpenTimeline = { navController.navigate(Routes.TIMELINE) },
                                onOpenSolarSystem = { navController.navigate(Routes.SOLAR) },
                                onOpenMonitor = { navController.navigate(Routes.MONITOR) },
                                onOpenQuests = { navController.navigate(Routes.QUESTS) },
                                onOpenAssistant = { navController.navigate(Routes.ASSISTANT) }
                            )
                        }
                        composable(
                            route = Routes.RESEARCH,
                            arguments = listOf(navArgument("q") { type = NavType.StringType; nullable = true; defaultValue = null })
                        ) { entry ->
                            val q = entry.arguments?.getString("q")?.let { runCatching { URLDecoder.decode(it, "UTF-8") }.getOrDefault(it) }
                            ResearchScreen(
                                initialQuery = q,
                                repo = viewModel.repo,
                                lang = lang,
                                onOpenMonument = { navController.navigate(Routes.location(it)) },
                                onOpenWiki = { title, sub, fb -> viewModel.openWiki(title, sub, fb) }
                            )
                        }
                        composable(Routes.MAP) {
                            WorldMapScreen(
                                repo = viewModel.repo,
                                lang = lang,
                                onOpenMonument = { navController.navigate(Routes.location(it)) }
                            )
                        }
                        composable(
                            route = Routes.DISTRICTS,
                            arguments = listOf(navArgument("q") { type = NavType.StringType; nullable = true; defaultValue = null })
                        ) { entry ->
                            val q = entry.arguments?.getString("q")?.let { runCatching { URLDecoder.decode(it, "UTF-8") }.getOrDefault(it) }
                            DistrictsScreen(
                                initialQuery = q,
                                repo = viewModel.repo,
                                lang = lang,
                                weatherMap = weatherMap,
                                onRequestWeather = viewModel::loadWeather,
                                onOpenMonument = { navController.navigate(Routes.location(it)) },
                                onOpenWiki = { title, sub, fb -> viewModel.openWiki(title, sub, fb) }
                            )
                        }
                        composable(Routes.CAMERAS) {
                            CamerasScreen(
                                repo = viewModel.repo,
                                lang = lang,
                                weatherMap = weatherMap,
                                onRequestWeather = viewModel::loadWeather,
                                onOpenAr = { navController.navigate(Routes.ar(it)) }
                            )
                        }
                        composable(Routes.PROFILE) {
                            ProfileScreen(
                                repo = viewModel.repo,
                                lang = lang,
                                progress = progress,
                                onLanguageChange = viewModel::setLanguage,
                                onAddSubmission = viewModel::addSubmission,
                                session = authSession,
                                authBusy = authBusy,
                                authMessage = authMessage,
                                syncing = syncing,
                                lastSyncedAt = lastSyncedAt,
                                onGoogleSignIn = viewModel::signInWithGoogle,
                                onSignOut = viewModel::signOut
                            )
                        }
                        composable(Routes.FIGURES) {
                            FiguresScreen(
                                repo = viewModel.repo,
                                lang = lang,
                                onOpenWiki = { title, sub, fb -> viewModel.openWiki(title, sub, fb) },
                                onBack = { navController.popBackStack() }
                            )
                        }
                        composable(Routes.CIVS) {
                            CivilizationsScreen(
                                repo = viewModel.repo,
                                lang = lang,
                                onOpenWiki = { title, sub, fb -> viewModel.openWiki(title, sub, fb) },
                                onBack = { navController.popBackStack() }
                            )
                        }
                        composable(Routes.TIMELINE) {
                            TimelineScreen(
                                repo = viewModel.repo,
                                lang = lang,
                                onOpenWiki = { title, sub, fb -> viewModel.openWiki(title, sub, fb) },
                                onBack = { navController.popBackStack() }
                            )
                        }
                        composable(Routes.SOLAR) {
                            SolarSystemScreen(
                                repo = viewModel.repo,
                                lang = lang,
                                onBack = { navController.popBackStack() }
                            )
                        }
                        composable(Routes.MONITOR) {
                            MonitorNewsScreen(
                                lang = lang,
                                news = news,
                                loading = newsLoading,
                                savedIds = progress.savedNewsIds,
                                onRefresh = viewModel::loadNews,
                                onToggleSave = viewModel::toggleSavedNews,
                                onBack = { navController.popBackStack() }
                            )
                        }
                        composable(Routes.QUESTS) {
                            QuestsQuizzesScreen(
                                repo = viewModel.repo,
                                lang = lang,
                                progress = progress,
                                onToggleStep = viewModel::toggleQuestStep,
                                onQuizScore = viewModel::recordQuizScore,
                                onOpenMonument = { navController.navigate(Routes.location(it)) },
                                onBack = { navController.popBackStack() }
                            )
                        }
                        composable(Routes.ASSISTANT) {
                            AssistantScreen(
                                repo = viewModel.repo,
                                lang = lang,
                                onOpenMonument = { navController.navigate(Routes.location(it)) },
                                onOpenResearch = { q -> navigateTop(Routes.research(q)) },
                                onBack = { navController.popBackStack() }
                            )
                        }
                        composable(
                            route = Routes.LOCATION,
                            arguments = listOf(navArgument("slug") { type = NavType.StringType })
                        ) { entry ->
                            val slug = entry.arguments?.getString("slug").orEmpty()
                            LocationDetailScreen(
                                slug = slug,
                                repo = viewModel.repo,
                                lang = lang,
                                weather = weatherMap[slug],
                                onRequestWeather = viewModel::loadWeather,
                                onMarkVisited = viewModel::markMonumentVisited,
                                onOpenAr = { navController.navigate(Routes.ar(it)) },
                                onOpenMonument = { navController.navigate(Routes.location(it)) },
                                onOpenWiki = { title, sub, fb -> viewModel.openWiki(title, sub, fb) },
                                onBack = { navController.popBackStack() }
                            )
                        }
                        composable(
                            route = Routes.AR,
                            arguments = listOf(navArgument("slug") { type = NavType.StringType })
                        ) { entry ->
                            val slug = entry.arguments?.getString("slug").orEmpty()
                            FieldArCameraScreen(
                                slug = slug,
                                repo = viewModel.repo,
                                lang = lang,
                                onBack = { navController.popBackStack() }
                            )
                        }
                    }
                }

                if (useRail && !isFullScreenOverlay) {
                    Row(
                        modifier = Modifier
                            .fillMaxSize()
                            .statusBarsPadding()
                            .navigationBarsPadding()
                    ) {
                        NavigationRail(
                            containerColor = GlassNavFill,
                            contentColor = TextPrimary,
                            modifier = Modifier
                                .fillMaxHeight()
                                .border(width = 1.dp, color = GlassBorder)
                        ) {
                            Spacer(Modifier.padding(top = 10.dp))
                            navItems.forEach { item ->
                                val selected = currentRoute.startsWith(item.basePrefix)
                                NavigationRailItem(
                                    selected = selected,
                                    onClick = { navigateTop(item.route) },
                                    icon = {
                                        Icon(item.icon, contentDescription = item.label, modifier = Modifier.size(20.dp))
                                    },
                                    label = { Text(item.label, fontSize = 10.sp, maxLines = 1) },
                                    colors = NavigationRailItemDefaults.colors(
                                        selectedIconColor = TextPrimary,
                                        selectedTextColor = SkyAccent,
                                        indicatorColor = SkyAccent.copy(alpha = 0.22f),
                                        unselectedIconColor = TextMuted,
                                        unselectedTextColor = TextMuted
                                    )
                                )
                            }
                        }
                        contentNavHost(Modifier.weight(1f).fillMaxHeight())
                    }
                } else {
                    Scaffold(
                        containerColor = Color.Transparent,
                        contentWindowInsets = WindowInsets.safeDrawing,
                        bottomBar = {
                            if (!isFullScreenOverlay) {
                                NavigationBar(
                                    containerColor = GlassNavFill,
                                    tonalElevation = 0.dp,
                                    modifier = Modifier.border(width = 0.5.dp, color = GlassBorder)
                                ) {
                                    // Keep compact phone bottom bar clean with 5 ergonomic destinations
                                    val phoneTabs = listOf(
                                        navItems[0], // Atlas
                                        navItems[1], // Research
                                        navItems[2], // Map
                                        navItems[3], // Districts
                                        navItems[5]  // Profile
                                    )
                                    phoneTabs.forEach { item ->
                                        val selected = currentRoute.startsWith(item.basePrefix)
                                        NavigationBarItem(
                                            selected = selected,
                                            onClick = { navigateTop(item.route) },
                                            icon = {
                                                Icon(item.icon, contentDescription = item.label, modifier = Modifier.size(21.dp))
                                            },
                                            label = {
                                                Text(
                                                    item.label,
                                                    fontSize = 10.sp,
                                                    fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                                                    maxLines = 1
                                                )
                                            },
                                            colors = NavigationBarItemDefaults.colors(
                                                selectedIconColor = TextPrimary,
                                                selectedTextColor = SkyAccent,
                                                indicatorColor = SkyAccent.copy(alpha = 0.22f),
                                                unselectedIconColor = TextMuted,
                                                unselectedTextColor = TextMuted
                                            )
                                        )
                                    }
                                }
                            }
                        }
                    ) { innerPadding ->
                        contentNavHost(
                            Modifier
                                .fillMaxSize()
                                .padding(innerPadding)
                        )
                    }
                }
            }
        }

        // Global Wikipedia deep-dive sheet modal
        wikiModal?.let { modal ->
            WikiReaderSheet(
                title = modal.title,
                subtitle = modal.subtitle,
                fallbackSummary = modal.fallbackSummary,
                article = modal.article,
                loading = modal.loading,
                openLabel = t.openOfficialPage,
                onDismiss = viewModel::closeWiki
            )
        }
    }
}
