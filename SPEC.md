# SPEC.md

Architecture and product specification. This is the reference; task files implement pieces of it.

## 1. Product loop

The app has one core loop, run as a daily session.

1. A session mixes new words with reviews that FSRS says are due.
2. Each word encounter is a game task. The task type escalates with the word's maturity:
   - New / early: recognition (multiple choice, definition to word).
   - Learning: cloze (fill the blank in an example sentence).
   - Maturing: production (type the word from its definition or a synonym).
   - Mature: use it (write a sentence; optional Claude evaluation).
3. Every encounter is multimodal: the user sees the word, reads it in a sentence, and can hear it.
4. The game outcome (correct/incorrect, speed, hint used) maps to an FSRS rating (Again, Hard, Good, Easy). FSRS updates the card and schedules the next review.
5. Session ends at the daily goal or when the due queue plus the new-word allotment is exhausted. XP, streak, and stats update.

Design target from the learning research: words need roughly 8 to 14 spaced, varied, multimodal encounters to stick. The loop exists to deliver those encounters efficiently, not to maximize taps.

## 2. Architecture

```
Expo universal app (iOS / Android / web, one TS codebase)
  ├── src/content/words.json               word content, bundled in the app
        │  @supabase/supabase-js (via TanStack Query)
        ▼
Supabase project "games-apps"
  ├── Postgres  (schema: little_lexicon)            per-user SRS state + logs
  ├── Auth                                 email + OAuth
  ├── Storage   (bucket: little-lexicon-audio)      reserved; audio is served by the web app's site (section 6)
  └── Edge Functions (little-lexicon-*)             optional runtime Claude calls, account deletion

Offline build-time pipeline (Node, not shipped in the app)
  ├── ingest word lists
  ├── hydrate from Open English WordNet
  ├── Claude API (batch) -> sentences, distractors, mnemonics, plain definitions
  ├── TTS (batch) -> MP3s
  └── export src/content/words.json
```

The pipeline runs on the developer machine or CI and is not part of the runtime. Per-user runtime cost for paid APIs is therefore near zero.

Word content is read-only and the same for every user, so it ships inside the app as a data file instead of living in Postgres. That keeps definitions available offline and removes a network request before every word. A few hundred words is about 450 KB (40 KB compressed); on web the file is a separate download. Supabase holds only per-user data. Word ids in the file are permanent, because saved progress refers to them; the pipeline refuses to export a file that would change one.

### Universal-app choice

One Expo app with Expo Router web output covers native and web from a single codebase. This fits "native first, web companion." A separate small marketing site can be added later if SEO matters; do not restructure the app for that. Ref: https://docs.expo.dev/router/reference/web/

## 3. Spaced-repetition engine (FSRS)

Use `ts-fsrs`. FSRS is the modern scheduler used in Anki; it models Difficulty, Stability, and Retrievability per card and takes a "desired retention" target rather than manual ease factors. Refs: https://github.com/open-spaced-repetition/ts-fsrs and the algorithm wiki https://github.com/open-spaced-repetition/fsrs4anki/wiki/ABC-of-FSRS

Rules:

- Default desired retention 0.90. User-adjustable 0.80 to 0.95 in settings (Phase 5+).
- Persist the full FSRS card state per user-word in `little_lexicon.user_word_state` (see schema).
- Log every review to `little_lexicon.review_logs`. This is required both for analytics and for later per-user parameter optimization.
- Map game outcome to rating:
  - Incorrect answer: `Again` (1).
  - Correct but a hint was used, or response time over a slow threshold: `Hard` (2).
  - Correct: `Good` (3).
  - Correct, fast, first attempt: `Easy` (4).
- Start with FSRS default weights. Do not build per-user weight optimization until a user has accumulated enough reviews (order of hundreds to a thousand). That is a later enhancement, not launch scope.

The wrapper and mapping are implemented in `src/srs/srs.ts` (starting artifact provided).

## 4. Data model

Full DDL is in `supabase/migrations/0001_init_little_lexicon_schema.sql`. Summary of tables in schema `little_lexicon`:

Content. The pipeline no longer fills these tables: word content ships as `src/content/words.json` (section 2). The demo backend reads that file; the Supabase backend still reads these tables and has to move to the file before Supabase mode is used. The pipeline's record (`pipeline/data/content-db.json`) keeps the same table and column names.

- `words` (headword, part_of_speech, ipa, syllables, frequency_rank, difficulty_tier, etymology, audio_url).
- `senses` (word_id, definition, plain_language_definition, sense_order, register).
- `example_sentences` (sense_id, text, audio_url, cloze_target, source, is_generated).
- `word_relations` (word_id, related_lemma, relation_type in synonym/antonym/hypernym).
- `mnemonics` (word_id, text, source, user_id nullable for personalized).
- `distractors` (sense_id, distractor_lemma, kind, difficulty).

Per-user (RLS: owner only):

- `profiles` (extends auth.users: level_estimate, daily_goal, desired_retention, interests, streak_count, streak_freeze_count, xp_total, fsrs_weights jsonb).
- `user_word_state` (the SRS table: due, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, state, last_review, learning_steps, first_seen_at, is_known, is_suspended). Unique on (user_id, word_id).
- `review_logs` (user_id, word_id, rating, state_before, game_mode, response_ms, scheduled_days, retrievability, reviewed_at).
- `game_sessions` (user_id, started_at, ended_at, words_reviewed, new_words, xp_earned, accuracy).
- `daily_stats` (user_id, day, reviews_done, new_learned, xp, goal_met). Drives streak and heatmap.
- `word_list` (user_id, word_id, added_at, removed_at). The saved words. A word stays saved until the user removes it (a soft remove). Sessions introduce saved words they have not shown yet before any other new word.
- `practice_logs` (user_id, word_id, correct, game_mode, answered_at). Answers in endless practice, which never writes `review_logs` or reschedules a card.
- `profiles.known_word_frequency` ('rarely', 'sometimes' or 'often'): how often practice shows a known word.

### Saved words and the word tracker

Every screen that shows a word has a bookmark that saves it for later: the Discover feed, the new-word card, the answer reveal in sessions and practice, the speed round, and All words. The Saved view lists every saved word, newest first, with a tracker line.

The tracker is built on the device from `review_logs` and `practice_logs` (`src/features/tracker`). Per word: answers in the past 7 days, how many of the last 5 answers were right, and whether the word is known. A word is known once it has been answered right on 5 separate days (local time) with no mistake since; any mistake, in any mode, starts the count again.

The Learning view of the Words tab lists every word the user has started, in three lists (`src/features/learning`):

- Learning: answered, and not known by the tracker's rule.
- Known: known by the tracker's rule.
- Due: due now on the review schedule (FSRS), the words a session would review. A due word is also in Learning or Known.

Each row shows the days toward known, the right answers out of all answers and the next review. An open row adds the latest answers, when the word was last and first tested, and when it was saved. The Learning, Due and Known counts on Home and Progress are the lengths of these lists, and tapping one opens its list. A word marked "I know it" with no answers is in none of them.

Endless practice draws from the whole collection, weighted per word (`src/features/games/practice.ts`). Saved words fill about half of the picks when every word has the same weight. A word with a mistake in the past 7 days has twice the weight. A known word has 0.2 (Rarely, the default), 0.5 (Sometimes) or 1 (As often as others) of the weight. A word does not come back within 8 picks. Sessions stay on FSRS and do not read the tracker.

## 5. Content pipeline (Phase 1)

Sourcing plan, cheapest viable first:

- **Word lists:** seed from public GRE/erudite lists (for example the aggregations under https://github.com/Xatta-Trone/gre-words-collection). Curate a master list of roughly 3,000 to 8,000 words. Treat aggregated lists as seeds, not authoritative content.
- **Definitions, synonyms, antonyms, examples:** Open English WordNet (open license, structured) as the backbone. Refs: https://github.com/globalwordnet/english-wordnet and https://en-word.net/ The pipeline downloads a pinned release and also takes US pronunciations from it. It is CC BY 4.0, so the app credits it on the Settings screen.
- **Etymology, IPA, extra examples, some audio:** Wiktionary via the Free Dictionary API for prototyping. Ref: https://dictionaryapi.dev/ (sources Wiktionary, CC BY-SA; unofficial rate limits, so batch politely and cache).
- **Related words / distractor candidates / frequency:** Datamuse. Ref: https://www.datamuse.com/api/ (free; note an API key becomes required Jan 1, 2027, at 100k requests/day; this is a build-time dependency, not runtime).
- **Fresh example sentences, distractors, mnemonics, plain-language definitions:** Claude API in batch mode (see cost model). Store all generated content in the words file so runtime never calls Claude for it. A distractor is a wrong definition, shown beside the real one in multiple choice.

Respect licensing: WordNet needs attribution; Wiktionary-derived verbatim text is CC BY-SA (share-alike). Owning Claude-generated derived content avoids runtime dependence on share-alike text. Merriam-Webster and Oxford are higher quality but carry commercial-licensing friction; do not wire them in unless a later decision calls for it.

## 6. Audio

- Pre-generate all audio once (decided 2026-10-12). Do not generate audio at runtime. On 2026-10-23 the corpus was 579 words and 2,397 sentences, 61.4 MB at 32 kbps.
- The clips are files on the web app's site, not bundled in the app (decided 2026-10-25, replacing bundling from 2026-10-12). Bundling them broke over-the-air updates: EAS Update allows at most 1,000 assets per update for each platform, and there are 2,976 clips. The pipeline writes them to `public/audio`, the web export copies them to the site, and the words file gives each word and sentence the URL of its clip with a hash of its bytes. The web app plays clips from its own site; native apps play them from the production site (`src/lib/clipUrl.ts`), so audio needs a connection. A clip that has not loaded after 4 seconds is replaced by the device's speech.
- Native apps keep every clip on the phone, like an offline language pack (decided 2026-10-25, `src/lib/audioPack`). On each launch the app compares the clips the words file uses with the files it has, deletes the unused ones and, on Wi-Fi, downloads the missing ones: about 61 MB the first time, then only new or remade clips. Files are named by the hash in their URL, so a remade clip is simply a new file. They live in the cache folder, which is not backed up (Apple asks this of files an app can download again) and which the system may clear when the phone is short of space; the next launch fetches them again. A clip not downloaded yet plays from the site.
- Prefer human pronunciations for headwords where freely available (US Wiktionary/Commons audio surfaced by the Free Dictionary API). Fall back to TTS for coverage and for all sentence audio.
- TTS provider: Kokoro-82M, an open model under the Apache 2.0 license, run on the developer's computer by the pipeline (decided 2026-10-22). It replaces Google Cloud Text-to-Speech with Chirp 3 HD voices (decided 2026-10-12), which never ran because it needed a Google Cloud project, billing and an API key. Kokoro needs no account and costs nothing. The word's IPA is converted to Kokoro's phoneme letters and pinned in the text, so the voice matches the pronunciation the app shows. Not compared by ear with Chirp 3 HD, which may sound more natural. Other options considered: OpenAI `gpt-4o-mini-tts`, and ElevenLabs for the most natural output at higher cost.
- When a word or sentence has no clip, the app speaks it with the device's synthesizer, choosing the most natural English voice the device offers.
- Corpus size is small and finite. Roughly 8,000 words plus 3 to 5 sentences each is on the order of a few million characters. With Kokoro there is no charge; the limits are run time (about 30 minutes per 3,000 clips on an Apple M5) and download size (about 20 KB per clip).

## 7. Claude API usage and cost model

Current lineup and pricing (verify at https://docs.claude.com/en/docs/about-claude/pricing before spending):

- Bulk generation: **Claude Haiku 4.5** (`claude-haiku-4-5`), $1 input / $5 output per million tokens.
- Quality tier for example sentences where Haiku output is weak: **Claude Sonnet 5** (`claude-sonnet-5`), introductory $2 / $10 per million tokens through Aug 31, 2026, then $3 / $15.
- Alternative for build-time content: **Google Gemini** (`gemini-3.8-flash`, falling back to `gemini-3.7-flash` and `gemini-3.5-flash-lite` when it is overloaded; `GEMINI_MODEL` to change the list), used when only `GEMINI_API_KEY` is set. It has a free tier (free-tier prompts may be used by Google to improve its products; these prompts hold only public dictionary definitions). Paid standard rates, per million tokens: $0.75 input / $3.75 output through 2026-12-31, doubling on 2027-01-01. The pipeline sends eight senses per request and validates the output with the same Zod schema. Ref: https://ai.google.dev/gemini-api/docs/pricing
- Cost levers: Batch API is 50% off; prompt caching cuts cached input up to 90%; stacked, up to about 95%. Use the Batch API for all Phase 1 generation and cache the shared instruction prefix. Refs: https://docs.claude.com/en/docs/build-with-claude/batch-processing and https://docs.claude.com/en/docs/build-with-claude/prompt-caching

Pre-generating for roughly 8,000 words (a few example sentences, a handful of distractors, one mnemonic, and a plain-language definition each) is a few million output tokens, a one-time cost on the order of tens of dollars with Haiku plus batch. Runtime Claude use is optional and limited to gated features (for example evaluating a user's own sentence), routed through a `little-lexicon-*` Edge Function, never from the client.

Structured output: prompt the model to return JSON only, parse defensively, strip any code fences, and validate with Zod before writing to Postgres. Reject and retry malformed rows rather than inserting them.

## 8. Gamification (Phase 5)

- Engagement layer: streaks with a limited streak-freeze, XP and levels, an adjustable daily goal, a weekly segmented leaderboard, achievements, immediate positive feedback on correct answers.
- Anti-gaming rules baked in from the start: XP scales with retrieval difficulty (production and cloze award more than multiple choice), and streak credit requires genuine review completion, not trivial taps. This keeps engagement aligned with learning rather than decoupled from it.
- Progress views: words known/learning/due, retention percentage, streak, XP and level, a calendar heatmap, and a forecast of upcoming reviews. Known and learning follow the word tracker and due follows the review schedule (section 4); each count opens its words in the Learning view.

## 9. Monetization

None. As of 2026-09-27 the goal is the best app possible, not revenue, so every feature is available to every user and there is no paywall, subscription or plan flag.

The two runtime Claude features (sentence evaluation and personalized content) still cost money per call, so they stay gated: the caller must be signed in, and each user gets a daily cap enforced server-side through `little_lexicon.ai_usage`.

## 10. Out of scope for v1

Social features beyond the leaderboard, user-authored decks, multi-language, and per-user FSRS weight optimization. Note them in `PROGRESS.md` as future work; do not build them in the initial phases.
