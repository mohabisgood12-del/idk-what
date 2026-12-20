package com.heritagear.app.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.heritagear.app.BuildConfig
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.AuthSession
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.data.UserProgressState
import com.heritagear.app.data.uiStrings
import kotlinx.coroutines.launch
import com.heritagear.app.ui.components.GlassBadge
import com.heritagear.app.ui.components.GlassCard
import com.heritagear.app.ui.components.GlassPanel
import com.heritagear.app.ui.components.GlassPillChip
import com.heritagear.app.ui.components.GlassPrimaryButton
import com.heritagear.app.ui.components.GlassSearchField
import com.heritagear.app.ui.components.SubScreenHeader
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.EmeraldAccent
import com.heritagear.app.ui.theme.GlassBorder
import com.heritagear.app.ui.theme.JetBrainsMono
import com.heritagear.app.ui.theme.SkyAccent
import com.heritagear.app.ui.theme.TextMuted
import com.heritagear.app.ui.theme.TextPrimary

private data class ChatEntry(
    val isUser: Boolean,
    val text: String,
    val monumentSlugs: List<Pair<String, String>> = emptyList()
)

@Composable
fun AssistantScreen(
    repo: HeritageRepository,
    lang: AppLanguage,
    onOpenMonument: (String) -> Unit,
    onOpenResearch: (String) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)
    var input by remember { mutableStateOf("") }
    val messages = remember {
        mutableStateListOf(
            ChatEntry(
                isUser = false,
                text = if (lang == AppLanguage.TR)
                    "Arşivdeki 72 anıt, 356 figür ve 218 medeniyet hakkında soru sorabilirsiniz. Örnek: \"Ayasofya\", \"Colosseum\", \"Mimar Sinan\"."
                else "Ask about any of the 72 monuments, 356 historical figures, or 218 civilizations in the archive."
            )
        )
    }

    fun ask(q: String) {
        val clean = q.trim()
        if (clean.length < 2) return
        messages.add(ChatEntry(isUser = true, text = clean))
        val ans = repo.answerArchiveQuestion(clean, lang)
        messages.add(
            ChatEntry(
                isUser = false,
                text = ans.text,
                monumentSlugs = ans.suggestions.map { it.localizedName(lang) to it.slug }
            )
        )
        input = ""
    }

    Column(modifier = modifier.fillMaxSize()) {
        SubScreenHeader(
            title = if (lang == AppLanguage.TR) "Kaynaklı Arşiv Asistanı" else "Grounded Archive Assistant",
            subtitle = if (lang == AppLanguage.TR) "Çevrimdışı yerel arşiv tarayıcı" else "Offline local archive lookup",
            onBack = onBack
        )
        LazyColumn(
            modifier = Modifier.weight(1f),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            items(messages) { msg ->
                GlassCard(
                    fillColor = if (msg.isUser) SkyAccent.copy(alpha = 0.16f) else com.heritagear.app.ui.theme.GlassFill,
                    borderColor = if (msg.isUser) SkyAccent.copy(alpha = 0.45f) else GlassBorder
                ) {
                    GlassBadge(
                        text = if (msg.isUser) (if (lang == AppLanguage.TR) "SORU" else "YOU") else "ARCHIVE",
                        accent = if (msg.isUser) SkyAccent else EmeraldAccent
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(msg.text, style = MaterialTheme.typography.bodyLarge)
                    if (msg.monumentSlugs.isNotEmpty()) {
                        Spacer(Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            msg.monumentSlugs.forEach { (name, slug) ->
                                GlassBadge(
                                    text = "$name →",
                                    accent = AmberAccent,
                                    modifier = Modifier.clickable { onOpenMonument(slug) }
                                )
                            }
                        }
                    }
                }
            }
        }
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            GlassSearchField(
                value = input,
                onValueChange = { input = it },
                placeholder = if (lang == AppLanguage.TR) "Soru yazın…" else "Ask the archive…",
                onSearch = { ask(input) }
            )
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                GlassPrimaryButton(
                    text = if (lang == AppLanguage.TR) "Arşive Sor" else "Ask Archive",
                    icon = Icons.Default.Send,
                    onClick = { ask(input) },
                    modifier = Modifier.weight(1f)
                )
                GlassPillChip(
                    label = "Wikipedia",
                    selected = false,
                    onClick = {
                        if (input.trim().length >= 2) onOpenResearch(input.trim())
                    }
                )
            }
        }
    }
}

@Composable
fun ProfileScreen(
    repo: HeritageRepository,
    lang: AppLanguage,
    progress: UserProgressState,
    onLanguageChange: (AppLanguage) -> Unit,
    onAddSubmission: (String, String, String, String) -> Unit,
    session: AuthSession? = null,
    authBusy: Boolean = false,
    authMessage: String? = null,
    syncing: Boolean = false,
    lastSyncedAt: Long? = null,
    onGoogleSignIn: (String) -> Unit = {},
    onSignOut: () -> Unit = {},
    modifier: Modifier = Modifier
) {
    val t = uiStrings(lang)
    val isTr = lang == AppLanguage.TR
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var subTitle by remember { mutableStateOf("") }
    var subDesc by remember { mutableStateOf("") }
    var subUrl by remember { mutableStateOf("") }
    var subSaved by remember { mutableStateOf(false) }
    var localAuthError by remember { mutableStateOf<String?>(null) }
    val googleClientId = BuildConfig.GOOGLE_SERVER_CLIENT_ID.trim()

    val textFieldColors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = SkyAccent,
        unfocusedBorderColor = GlassBorder,
        focusedTextColor = TextPrimary,
        unfocusedTextColor = TextPrimary,
        cursorColor = SkyAccent,
        focusedLabelColor = SkyAccent,
        unfocusedLabelColor = TextMuted
    )

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            GlassPanel {
                GlassBadge(text = "HERITAGEAR · ANDROID", accent = SkyAccent)
                Spacer(Modifier.height(8.dp))
                Text(
                    text = if (lang == AppLanguage.TR) "Keşif Profili & Ayarlar" else "Explorer Profile & Settings",
                    style = MaterialTheme.typography.headlineLarge
                )
                Spacer(Modifier.height(12.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text("${progress.visitedSlugs.size}", fontFamily = JetBrainsMono, fontSize = 20.sp, color = SkyAccent)
                        Text(if (lang == AppLanguage.TR) "Ziyaret" else "Visited", style = MaterialTheme.typography.labelSmall)
                    }
                    Column {
                        Text("${progress.completedSteps.size}", fontFamily = JetBrainsMono, fontSize = 20.sp, color = EmeraldAccent)
                        Text(if (lang == AppLanguage.TR) "Durak" else "Steps", style = MaterialTheme.typography.labelSmall)
                    }
                    Column {
                        Text("${progress.quizScores.size}/${repo.quizzes.size}", fontFamily = JetBrainsMono, fontSize = 20.sp, color = AmberAccent)
                        Text(if (lang == AppLanguage.TR) "Test" else "Quizzes", style = MaterialTheme.typography.labelSmall)
                    }
                    Column {
                        Text("${progress.savedNewsIds.size}", fontFamily = JetBrainsMono, fontSize = 20.sp, color = TextPrimary)
                        Text(t.saved, style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
        }

        // HeritageAR account: Google Sign-In + cloud progress sync
        item {
            GlassCard {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.AccountCircle, contentDescription = null, tint = SkyAccent)
                    Text(
                        text = if (isTr) "Hesabım" else "My Account",
                        style = MaterialTheme.typography.titleLarge
                    )
                }
                Spacer(Modifier.height(8.dp))
                if (session != null) {
                    Text(session.user.displayName.ifBlank { session.user.email }, style = MaterialTheme.typography.titleMedium)
                    Text(session.user.email, style = MaterialTheme.typography.bodySmall, color = TextMuted)
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = when {
                            authBusy -> if (isTr) "Bağlanıyor…" else "Connecting…"
                            syncing -> if (isTr) "İlerleme hesabınıza kaydediliyor…" else "Saving your progress to your account…"
                            lastSyncedAt != null -> if (isTr) "İlerleme hesabınıza kaydedildi ✓" else "Progress saved to your account ✓"
                            else -> if (isTr) "İlerlemeniz birazdan hesabınızla eşitlenecek." else "Your progress will sync with your account shortly."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = EmeraldAccent
                    )
                    if (!authMessage.isNullOrBlank()) {
                        Spacer(Modifier.height(6.dp))
                        Text(authMessage, style = MaterialTheme.typography.bodySmall, color = AmberAccent)
                    }
                    Spacer(Modifier.height(10.dp))
                    GlassPillChip(
                        label = if (isTr) "Çıkış Yap" else "Sign out",
                        selected = false,
                        onClick = {
                            localAuthError = null
                            onSignOut()
                        }
                    )
                } else {
                    Text(
                        text = if (isTr)
                            "Google hesabınızla giriş yapın; ziyaret ettiğiniz anıtlar, tamamladığınız duraklar, test puanlarınız ve notlarınız hesabınıza kaydedilir ve tüm cihazlarınızda eşitlenir."
                        else
                            "Sign in with Google to save your visited monuments, completed quest steps, quiz scores and notes to your account and keep them in sync across devices.",
                        style = MaterialTheme.typography.bodySmall
                    )
                    Spacer(Modifier.height(12.dp))
                    GlassPrimaryButton(
                        text = if (authBusy) {
                            if (isTr) "Google hesabı doğrulanıyor…" else "Verifying Google account…"
                        } else {
                            if (isTr) "Google ile Giriş Yap" else "Continue with Google"
                        },
                        icon = Icons.Default.AccountCircle,
                        enabled = !authBusy,
                        onClick = {
                            localAuthError = null
                            if (googleClientId.isBlank()) {
                                localAuthError = if (isTr)
                                    "Bu APK derlemesinde Google istemci kimliği tanımlı değil (GOOGLE_SERVER_CLIENT_ID)."
                                else
                                    "This APK build has no Google client ID configured (GOOGLE_SERVER_CLIENT_ID)."
                                return@GlassPrimaryButton
                            }
                            scope.launch {
                                try {
                                    val credentialManager = CredentialManager.create(context)
                                    val option = GetGoogleIdOption.Builder()
                                        .setFilterByAuthorizedAccounts(false)
                                        .setServerClientId(googleClientId)
                                        .setAutoSelectEnabled(false)
                                        .build()
                                    val request = GetCredentialRequest.Builder()
                                        .addCredentialOption(option)
                                        .build()
                                    val result = credentialManager.getCredential(context, request)
                                    val credential = result.credential
                                    val idToken = when {
                                        credential is GoogleIdTokenCredential &&
                                            credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL ->
                                            credential.idToken
                                        credential is CustomCredential &&
                                            credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL ->
                                            GoogleIdTokenCredential.createFrom(credential.data).idToken
                                        else -> null
                                    }
                                    if (idToken != null) {
                                        onGoogleSignIn(idToken)
                                    } else {
                                        localAuthError = if (isTr)
                                            "Google kimlik anahtarı alınamadı."
                                        else
                                            "Google did not return an ID token."
                                    }
                                } catch (_: GetCredentialException) {
                                    localAuthError = if (isTr)
                                        "Google girişi iptal edildi veya cihazda Google hesabı bulunamadı. Google Play Hizmetleri'nin yüklü ve güncel olduğundan emin olun."
                                    else
                                        "Google sign-in was cancelled or no Google account is available on this device. Make sure Google Play services is installed and up to date."
                                } catch (_: Exception) {
                                    localAuthError = if (isTr)
                                        "Google ile giriş başlatılamadı."
                                    else
                                        "Could not start Google sign-in."
                                }
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (googleClientId.isBlank()) {
                        Spacer(Modifier.height(8.dp))
                        Text(
                            text = if (isTr)
                                "Not: Bu derleme Google istemci kimliği olmadan oluşturuldu; giriş için GOOGLE_SERVER_CLIENT_ID ile yeniden derlenmesi gerekir."
                            else
                                "Note: this build was produced without a Google client ID; sign-in needs a rebuild with GOOGLE_SERVER_CLIENT_ID.",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextMuted
                        )
                    }
                    val shownError = localAuthError ?: authMessage
                    if (!shownError.isNullOrBlank()) {
                        Spacer(Modifier.height(8.dp))
                        Text(shownError, style = MaterialTheme.typography.bodySmall, color = AmberAccent)
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = if (isTr)
                            "Misafir olarak da kullanabilirsiniz; bu durumda ilerleme yalnızca bu cihazda saklanır."
                        else
                            "You can keep using the app as a guest; progress then stays only on this device.",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextMuted
                    )
                }
            }
        }

        // Language Switcher (TR / EN / AR RTL)
        item {
            GlassCard {
                Text(t.languageLabel, style = MaterialTheme.typography.titleLarge)
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AppLanguage.entries.forEach { code ->
                        GlassPillChip(
                            label = when (code) {
                                AppLanguage.TR -> "Türkçe (TR)"
                                AppLanguage.EN -> "English (EN)"
                                AppLanguage.AR -> "العربية (RTL)"
                            },
                            selected = lang == code,
                            onClick = { onLanguageChange(code) }
                        )
                    }
                }
            }
        }

        // Contribute a Correction / Source (saved locally)
        item {
            GlassCard {
                Text(t.contributions, style = MaterialTheme.typography.titleLarge)
                Spacer(Modifier.height(4.dp))
                Text(
                    text = if (lang == AppLanguage.TR) "Kaynak veya düzeltme notu ekleyin (cihazınızda güvenle saklanır)."
                    else "Save a source citation or historical correction note on your device.",
                    style = MaterialTheme.typography.bodySmall
                )
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = subTitle,
                    onValueChange = { subTitle = it; subSaved = false },
                    label = { Text(if (lang == AppLanguage.TR) "Başlık" else "Title") },
                    singleLine = true,
                    colors = textFieldColors,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = subDesc,
                    onValueChange = { subDesc = it; subSaved = false },
                    label = { Text(if (lang == AppLanguage.TR) "Açıklama" else "Description") },
                    colors = textFieldColors,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = subUrl,
                    onValueChange = { subUrl = it; subSaved = false },
                    label = { Text(if (lang == AppLanguage.TR) "Kaynak URL (opsiyonel)" else "Source URL (optional)") },
                    singleLine = true,
                    colors = textFieldColors,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(12.dp))
                GlassPrimaryButton(
                    text = if (subSaved) (if (lang == AppLanguage.TR) "Kaydedildi ✓" else "Saved ✓")
                    else (if (lang == AppLanguage.TR) "Notu Kaydet" else "Save Contribution"),
                    enabled = subTitle.trim().length >= 3 && subDesc.trim().length >= 6,
                    onClick = {
                        onAddSubmission("SOURCE_REFERENCE", subTitle, subDesc, subUrl)
                        subTitle = ""
                        subDesc = ""
                        subUrl = ""
                        subSaved = true
                    },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        if (progress.submissions.isNotEmpty()) {
            item {
                Text(
                    text = if (lang == AppLanguage.TR) "Kaydedilen Katkılar (${progress.submissions.size})"
                    else "Saved Notes (${progress.submissions.size})",
                    style = MaterialTheme.typography.titleMedium
                )
            }
            items(progress.submissions, key = { it.id }) { s ->
                GlassCard {
                    Text(s.title, style = MaterialTheme.typography.titleMedium)
                    Text(s.description, style = MaterialTheme.typography.bodySmall)
                }
            }
        }

        // Privacy & Adaptive Info
        item {
            GlassCard {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.Shield, contentDescription = null, tint = EmeraldAccent)
                    Text(t.privacy, style = MaterialTheme.typography.titleLarge)
                }
                Spacer(Modifier.height(6.dp))
                Text(
                    text = if (lang == AppLanguage.TR)
                        "Kamera ve konum izinleri yalnızca siz talep ettiğinizde kullanılır; hiçbir fotoğraf veya kişisel veri sunucuya gönderilmez. Arayüz telefon, tablet ve bilgisayar ekran boyutlarına ve yatay/dikey yöne otomatik uyum sağlar."
                    else
                        "Camera and location permissions are requested only when you launch Field AR or proximity sorting; no photos or personal data leave your device. The layout adapts automatically across phone, tablet, and desktop orientations.",
                    style = MaterialTheme.typography.bodySmall
                )
            }
        }

        item { Spacer(Modifier.height(20.dp)) }
    }
}
