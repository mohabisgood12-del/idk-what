package com.heritagear.app.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.RadioButtonUnchecked
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import com.heritagear.app.data.AppLanguage
import com.heritagear.app.data.HeritageRepository
import com.heritagear.app.data.Quiz
import com.heritagear.app.data.UserProgressState
import com.heritagear.app.ui.components.GlassBadge
import com.heritagear.app.ui.components.GlassCard
import com.heritagear.app.ui.components.GlassPanel
import com.heritagear.app.ui.components.GlassPrimaryButton
import com.heritagear.app.ui.components.GlassSecondaryButton
import com.heritagear.app.ui.components.SubScreenHeader
import com.heritagear.app.ui.theme.AmberAccent
import com.heritagear.app.ui.theme.EmeraldAccent
import com.heritagear.app.ui.theme.GlassBorder
import com.heritagear.app.ui.theme.GlassFill
import com.heritagear.app.ui.theme.RoseAccent
import com.heritagear.app.ui.theme.SkyAccent
import com.heritagear.app.ui.theme.TextMuted
import com.heritagear.app.ui.theme.TextPrimary

@Composable
fun QuestsQuizzesScreen(
    repo: HeritageRepository,
    lang: AppLanguage,
    progress: UserProgressState,
    onToggleStep: (String, Int) -> Unit,
    onQuizScore: (String, Int) -> Unit,
    onOpenMonument: (String) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)
    var activeQuiz by remember { mutableStateOf<Quiz?>(null) }
    val selectedAnswers = remember { mutableStateMapOf<Int, Int>() }
    var submitted by remember { mutableStateOf(false) }

    Column(modifier = modifier.fillMaxSize()) {
        SubScreenHeader(
            title = if (lang == AppLanguage.TR) "Keşif Rotaları & Testler" else "Field Quests & Quizzes",
            subtitle = "${progress.completedSteps.size} steps · ${progress.quizScores.size}/${repo.quizzes.size} quizzes",
            onBack = {
                if (activeQuiz != null) {
                    activeQuiz = null
                    submitted = false
                    selectedAnswers.clear()
                } else {
                    onBack()
                }
            }
        )

        val qz = activeQuiz
        if (qz != null) {
            val score = if (submitted) {
                qz.questions.indices.count { selectedAnswers[it] == qz.questions[it].correctIndex }
            } else 0

            LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                item {
                    GlassPanel {
                        Text(qz.title, style = MaterialTheme.typography.headlineMedium)
                        Spacer(Modifier.height(4.dp))
                        Text(qz.description, style = MaterialTheme.typography.bodyMedium)
                        if (submitted) {
                            Spacer(Modifier.height(10.dp))
                            GlassBadge(
                                text = "Score: $score / ${qz.questions.size}",
                                accent = if (score >= qz.questions.size / 2) EmeraldAccent else AmberAccent
                            )
                        }
                    }
                }
                items(qz.questions.size) { qIdx ->
                    val question = qz.questions[qIdx]
                    val chosen = selectedAnswers[qIdx]
                    GlassCard {
                        Text("${qIdx + 1}. ${question.question}", style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(10.dp))
                        question.options.forEachIndexed { optIdx, opt ->
                            val isSelected = chosen == optIdx
                            val isCorrect = optIdx == question.correctIndex
                            val borderColor = when {
                                submitted && isCorrect -> EmeraldAccent
                                submitted && isSelected && !isCorrect -> RoseAccent
                                isSelected -> SkyAccent
                                else -> GlassBorder
                            }
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 4.dp)
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(if (isSelected) borderColor.copy(alpha = 0.16f) else GlassFill)
                                    .border(1.dp, borderColor, RoundedCornerShape(14.dp))
                                    .clickable(enabled = !submitted) { selectedAnswers[qIdx] = optIdx }
                                    .padding(horizontal = 14.dp, vertical = 12.dp)
                            ) {
                                Text(opt, style = MaterialTheme.typography.bodyMedium.copy(color = TextPrimary))
                            }
                        }
                        if (submitted) {
                            Spacer(Modifier.height(8.dp))
                            Text(question.explanation, style = MaterialTheme.typography.bodySmall)
                            Text("Source: ${question.sourceLabel}", style = MaterialTheme.typography.labelSmall.copy(color = SkyAccent))
                        }
                    }
                }
                item {
                    if (!submitted) {
                        GlassPrimaryButton(
                            text = if (lang == AppLanguage.TR) "Testi Tamamla" else "Submit Quiz",
                            enabled = selectedAnswers.size == qz.questions.size,
                            onClick = {
                                submitted = true
                                val finalScore = qz.questions.indices.count { selectedAnswers[it] == qz.questions[it].correctIndex }
                                onQuizScore(qz.id, finalScore)
                            },
                            modifier = Modifier.fillMaxWidth()
                        )
                    } else {
                        GlassSecondaryButton(
                            text = if (lang == AppLanguage.TR) "Listeye Dön" else "Back to Quests",
                            onClick = {
                                activeQuiz = null
                                submitted = false
                                selectedAnswers.clear()
                            },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    Spacer(Modifier.height(20.dp))
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                items(repo.quests, key = { it.id }) { quest ->
                    val doneCount = quest.steps.indices.count { progress.completedSteps.contains("${quest.id}:$it") }
                    GlassCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            GlassBadge(text = "${quest.difficulty} · ${quest.estimatedMinutes} min", accent = SkyAccent)
                            GlassBadge(
                                text = "$doneCount / ${quest.steps.size}",
                                accent = if (doneCount == quest.steps.size) EmeraldAccent else AmberAccent
                            )
                        }
                        Spacer(Modifier.height(8.dp))
                        Text(quest.title, style = MaterialTheme.typography.headlineMedium)
                        Text(quest.description, style = MaterialTheme.typography.bodyMedium)
                        Spacer(Modifier.height(10.dp))
                        quest.steps.forEachIndexed { idx, step ->
                            val done = progress.completedSteps.contains("${quest.id}:$idx")
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .clickable { onToggleStep(quest.id, idx) }
                                    .padding(vertical = 8.dp),
                                verticalAlignment = Alignment.Top
                            ) {
                                Icon(
                                    imageVector = if (done) Icons.Default.CheckCircle else Icons.Default.RadioButtonUnchecked,
                                    contentDescription = null,
                                    tint = if (done) EmeraldAccent else TextMuted,
                                    modifier = Modifier.size(22.dp)
                                )
                                Spacer(Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "${idx + 1}. ${step.title}",
                                        style = MaterialTheme.typography.titleMedium.copy(
                                            textDecoration = if (done) TextDecoration.LineThrough else TextDecoration.None
                                        )
                                    )
                                    Text(step.description, style = MaterialTheme.typography.bodySmall)
                                    step.locationSlug?.let { slug ->
                                        Text(
                                            text = if (lang == AppLanguage.TR) "Anıt dosyasını aç →" else "Open monument →",
                                            style = MaterialTheme.typography.labelSmall.copy(color = SkyAccent),
                                            modifier = Modifier
                                                .padding(top = 3.dp)
                                                .clickable { onOpenMonument(slug) }
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                item {
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = if (lang == AppLanguage.TR) "Kaynaklı Bilgi Testleri" else "Source-Cited Quizzes",
                        style = MaterialTheme.typography.headlineMedium
                    )
                }
                items(repo.quizzes, key = { it.id }) { quiz ->
                    val best = progress.quizScores[quiz.id]
                    GlassCard(
                        onClick = {
                            selectedAnswers.clear()
                            submitted = false
                            activeQuiz = quiz
                        }
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(quiz.title, style = MaterialTheme.typography.titleMedium)
                                Text(quiz.description, style = MaterialTheme.typography.bodySmall)
                            }
                            if (best != null) {
                                GlassBadge(text = "Best $best/${quiz.questions.size}", accent = EmeraldAccent)
                            } else {
                                GlassBadge(text = "${quiz.questions.size} Q", accent = SkyAccent)
                            }
                        }
                    }
                }

                item {
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = if (lang == AppLanguage.TR) "Rozetler" else "Achievements",
                        style = MaterialTheme.typography.headlineMedium
                    )
                }
                items(repo.achievements, key = { it.id }) { ach ->
                    val unlocked = progress.visitedSlugs.size >= 3 || progress.quizScores.isNotEmpty()
                    GlassCard {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Icons.Default.EmojiEvents,
                                contentDescription = null,
                                tint = if (unlocked) AmberAccent else TextMuted,
                                modifier = Modifier.size(28.dp)
                            )
                            Spacer(Modifier.width(12.dp))
                            Column {
                                Text(ach.title, style = MaterialTheme.typography.titleMedium)
                                Text(ach.description, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                }
                item { Spacer(Modifier.height(20.dp)) }
            }
        }
    }
}
