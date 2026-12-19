# HeritageAR — Android

Native Kotlin & Jetpack Compose rewrite of **HeritageAR**, a global historical and architectural atlas.

## Features
- **Responsive Multi-Device Layout**: Adapts automatically to phones, tablets, foldables, and desktop/ChromeOS windows in both portrait and landscape orientations (`NavigationBar` on compact width, `NavigationRail` and split panes on wide screens).
- **Atlas Home**: Interactive draggable 3D rotating globe plotted with 72 curated monuments, live search, region/category filters, and 17 bundled monument photographs.
- **Monument Dossier**: Live Open-Meteo weather, historical timeline with source links, interactive Before/After comparison slider, 3D architectural massing preview, nearby cameras, and Field AR camera mode (CameraX).
- **World Map**: Interactive pan/zoom map with monument & camera pins and optional GPS proximity sorting.
- **Districts Scanner**: 301 global provinces, districts, and neighborhoods (including all 81 provinces of Türkiye) with live weather, 3D massing, and Wikipedia deep dives.
- **Global Camera Stations**: 152 authorized camera directory entries with live weather, AR launch, and official portal links.
- **Prime Research & Archives**: Unified parallel search across local archives and live Wikipedia REST/Search API (`TR`, `EN`, `AR`), plus 356 historical figures, 218 civilizations, and a 17,000-year timeline.
- **3D Solar System Orrery**: Animated orbital viewer with interactive planet selection and telemetry.
- **World Monitor**: Live keyless RSS feed reader (BBC World, Al Jazeera, DW World) with persistent bookmarks.
- **Quests, Quizzes & Profile**: Step-by-step field quests, source-cited quizzes, offline archive assistant, DataStore persistence, local contribution notes, and live **TR / EN / AR (RTL)** language switching.

## Build
Open in Android Studio or build with `./gradlew :app:assembleDebug` (APK output at `app/build/outputs/apk/debug/app-debug.apk`).
