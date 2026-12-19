# AI Assistant System

## 1. Design goals and defaults

- **Groundedness over fluency:** answers must come from retrieved HeritageAR database records, with citations and
  uncertainty notes. The assistant must say when the database does not record something rather than invent
  dates, names, events, measurements or sources.
- **Safe default:** `AI_PROVIDER=none` is the default. In this mode the assistant makes **no external network
  calls** and uses a deterministic extractive fallback that can only repeat/select text present in the database.
- **Provider-agnostic:** a small `AssistantProvider` interface isolates `openai-compatible` and `anthropic`
  adapters. Keys are server-side only.
- **Graceful degradation:** if a configured provider errors, times out or returns empty content, the service
  falls back to extractive mode and tells the user that happened.
- **Honest labelling:** every response carries `mode` (`"extractive_fallback"` or `"ai"`), `provider` (name or
  `null`), `citations[]`, `uncertainties[]` and `language`. AI-generated answers are treated as `AI_GENERATED`
  content and must not be presented as verified fact.

## 2. Configuration

Environment variables (see `.env.example`):

| Variable | Default | Meaning |
| --- | --- | --- |
| `AI_PROVIDER` | `none` | `none`, `openai-compatible` or `anthropic` |
| `AI_API_KEY` | empty | Server-side API key. Never sent to the browser or logged |
| `AI_MODEL` | empty | Model identifier for the provider |
| `AI_BASE_URL` | empty | Override base URL. `openai-compatible` defaults to `https://api.openai.com/v1`; `anthropic` to `https://api.anthropic.com` |
| `AI_MAX_OUTPUT_TOKENS` | `600` | Max tokens requested from the provider |
| `AI_TIMEOUT_MS` | `20000` | Upstream request timeout |

`config.ai.configured` is true only when `AI_PROVIDER` is not `none` **and** `AI_API_KEY` and `AI_MODEL` are
both non-empty. Otherwise `getConfiguredProvider()` returns `null` and the fallback is used. A misconfigured
provider name falls back to `none`.

## 3. Request flow

`POST /api/v1/assistant/ask` (rate limit: 15 requests/min/IP; body `{ locationId?, question, language? }`):

1. **Language detection** (`retrieval.ts`): explicit `language` wins (`tr`/`en`/`ar`); otherwise Arabic script
   → `ar`, Turkish hints/diacritics → `tr`, else `en`.
2. **Context retrieval** (`retrieveContext`):
   - Load the target location by `locationId` if given.
   - Otherwise call `findNamedLocation(question)`: search the full question, then contiguous 2–4-word phrases
     (longest first) and single words (bounded attempts), accepting only a strong name match (score ≥ 58) so an
     unrelated question is not attached to a random location. If nothing matches, `locationId` stays null.
   - Load the location's timeline events with their claims and sources, direct claims with sources, present
     info and media provenance, and build a structured plain-text context (`contextText`) plus a citation list
     (`Source` title/publisher/URL) and an `uncertainties` list derived from verification statuses (e.g.
     single-source, conflicting, unverified content).
3. **Mode selection:**
   - If no provider is configured **or** no location matched → `buildExtractiveAnswer()` (no network).
   - Else call the provider with a strict system prompt and the retrieved context; replace `[S#]` source tags
     with `[sourceName]` markers and resolve used citations.
   - On provider exception → log warning and use the extractive fallback with an extra uncertainty note.
4. **Response** (`AssistantAnswerDTO`): `{ answer, mode, provider, locationId, citations, uncertainties,
   language }`.

There is no conversation memory, streaming, embeddings or vector database. Retrieval is deterministic database
lookup scoped to one location (or one located named entity) per question.

## 4. The provider contract

`apps/api/src/modules/assistant/providers/index.ts` defines:

```ts
interface AssistantProvider {
  readonly name: string;
  complete(request: {
    system: string;
    messages: { role: 'user' | 'assistant'; content: string }[];
    language: string;
    maxOutputTokens: number;
    timeoutMs: number;
  }): Promise<string>;
}
```

- `OpenAICompatibleProvider`: POSTs to `${baseUrl}/chat/completions` with `Authorization: Bearer <key>`,
  `model`, `messages` (system + conversation), `max_tokens`, `temperature: 0.1`. Reads
  `choices[0].message.content`.
- `AnthropicProvider`: POSTs to `${baseUrl}/v1/messages` with `x-api-key`, `anthropic-version: 2023-06-01`,
  `system`, `messages`, `max_tokens`, `temperature: 0.1`. Reads concatenated `text` content blocks.
- Both use `fetch` with `AbortSignal.timeout` and throw `AppError(502, 'AI_PROVIDER_UNAVAILABLE' | 'AI_PROVIDER_ERROR')`
  on network/HTTP/empty responses. The service catches these and falls back.
- The system prompt (built in `service.ts`) instructs the model to answer in the requested language, use **only**
  the supplied context, refuse to invent missing facts, preserve proper names, distinguish verified /
  single-source / conflicting / unverified information, cite with `[S#]` markers matching the numbered context
  sources, and never claim live operational information.

**Implementation status:** the provider adapters are implemented and type-checked, but have **not** been
exercised against live OpenAI/Anthropic APIs in this environment — no keys were available and no paid resources
were used. Only the extractive fallback path is covered by automated tests. Treat the adapters as untested
integration code until verified with a real key in a staging environment.

## 5. Extractive fallback (default, tested)

`providers/fallback.ts`:

- If no location matched: returns a localised message that no matching historical location was found, plus
  guidance (try naming a location, use search, check sources), with no citations.
- Otherwise splits the retrieved context into candidate passages (headings, timeline entries, claims, present
  info), scores them by keyword overlap with the question (stop-words removed, words > 2 characters), and selects
  the best few passages. If nothing overlaps, it selects a small set of the first/representative passages.
- Produces an answer in the requested language using translations of a few template phrases (`en`, `tr`, `ar`),
  and explicitly notes that the answer was assembled from database records without an AI model.
- Returns the citations referenced by inline `[S#]` tags in the selected passages. If the selected passages have
  no tags, up to 3 of the location's recorded sources are attached so a matched answer is not citation-less;
  if the location records no sources, the array is empty.

The fallback cannot generate new facts: at worst it quotes irrelevant database text, which the citation list
makes visible.

## 6. Safety and anti-hallucination measures

- Retrieval is strictly limited to the HeritageAR database; no web search or model-browsing tool is provided.
- AI answers are labelled `mode: "ai"` and always include the uncertainty: "AI-generated summary: verify against
  the cited sources before relying on it."
- Every answer carries a `citations` array (`label`, `url`, `sourceName`). In fallback mode the selected
  passages' inline `[S#]` sources are returned; if those passages carry no tags, up to 3 of the location's
  recorded sources are attached. In AI mode, sources referenced by `[S#]` tags are returned, or the first five
  retrieved sources if the model ignored the tags. A location with no recorded sources (or a question with no
  matching location) legitimately returns an empty array.
- Low temperature (0.1) reduces variation; token and time limits bound cost and latency.
- Prompt injection through user questions or stored text is mitigated by the system prompt and server-side
  context construction, but is **not eliminated**: a model could still be manipulated or hallucinate. Never
  auto-publish AI output as verified content. AI-generated claims, if ever stored, must use the `AI_GENERATED`
  verification status.
- The assistant endpoint is public and rate-limited (15/min/IP); when a paid provider is enabled this is the
  main cost-abuse surface. Consider authentication or a global budget before enabling in production.

## 7. Languages

Requested/response language supports `en`, `tr`, `ar`. Context text is largely English database content (the
seed is English), so Turkish/Arabic answers in fallback mode are built from English passages with localised
template text. Model answers when a provider is enabled are requested in the target language but accuracy in
Turkish/Arabic has not been evaluated.

## 8. Enabling a real AI provider (staging checklist)

1. Obtain an API key from your chosen provider (paid service — requires budget approval).
2. Set `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` (and `AI_BASE_URL` if not using the default endpoint) in the
   server environment only. Never put keys in `VITE_*` variables or the web app.
3. Confirm outbound HTTPS access from the API host to the provider.
4. Test question answering, citation tag replacement, timeouts/failures (fallback), and cost/rate limits.
5. Update [PRIVACY.md](PRIVACY.md) and the `/privacy` page to disclose the provider and data sent (question +
   retrieved context).
6. Consider restricting the endpoint (auth or stricter limiter) to control spend.

## 9. Known limitations / roadmap

- Provider adapters untested against live APIs; no retry/back-off or token accounting.
- Single-turn only; no conversation history, streaming or follow-up context.
- Location binding is keyword/Levenshtein-search based, not entity recognition; ambiguous questions may match
  the wrong location or none.
- Fallback answers may be terse or quote suboptimal passages when the question wording differs from stored text.
- No automated evaluation dataset for answer quality or hallucination rate.
- No output-side moderation or schema validation of model text beyond source-tag replacement.
- Non-English DB content is limited, limiting multilingual quality.
