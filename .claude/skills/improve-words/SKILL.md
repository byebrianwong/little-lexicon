---
name: improve-words
description: Review and improve Little Lexicon's word entries (dictionary definition, plain definition, example sentences, quiz wrong answers, memory hook, synonyms and antonyms) and their extras (origin, roots, tone, watch-out note, pairings, other meanings) inside a Claude Code session, with no paid API. Use when asked to improve, review, fix or curate word content, write word origins or extras, or when a word shows wrong or weak content in the app.
---

# Improve word entries

You are the writer and the judge. You read a worksheet of word entries, score
each one against the rubric below, rewrite what scores under 4, and hand the
worksheet back. Tools in `pipeline/` pick the words, check your work against
fixed rules, and write it into the record.

This costs nothing beyond the Claude Code session. Do not call the Claude or
Gemini APIs, and do not ask for an API key. (The pipeline's Gemini stages are an
older, separate path. They skip any word curated here.)

## Start here

A new session picks up where the last one stopped:

1. `cd pipeline && npm ci` if `node_modules` is missing.
2. `npx tsx src/curate.ts status`. It shows how many words are reviewed, which
   are flagged for a person, and the most common problems in the rest.
3. Run the loop below, or "Big runs" for more than about 15 words. `next`
   chooses the words: first any reviewed without a second reviewer, then words
   that give the answer away, then the rest in record order.
   Origins, roots, tone, watch-out notes, pairings and other meanings have
   their own worksheets and rubric: see "Extras" at the end.
4. After `apply`, commit, open or update a pull request, and add a line to the
   "Curation log" at the end of PROGRESS.md (date, words, verdicts, anything new
   you learned).
5. Before you finish, put what this run taught you into the repo, not into
   session memory, so the next session gets it. Add each new reason the second
   reviewer failed an entry to "Traps found so far". Change this skill or
   `pipeline/src/curate.ts` where the run hit a gap. Update "Where to pick up"
   in PROGRESS.md with the new counts.

## Learners' reports

Learners can report a problem with a word from the new-word card, the answer
reveal and the word list (the "⋯" menu, then "Report a problem"). Each report has a reason
(definition, example, pronunciation, answers, hook, other), an optional note
and the screen it came from. Reports are stored in Supabase
(`little_lexicon.word_reports`, migration 0012). Demo mode keeps them on the
device, so the live demo site sends none.

Handle open reports before other words. From `pipeline/`:

1. `npx tsx src/curate.ts reports` fetches the open reports, saves them to
   `out/curate/reports.json` and lists them by word. It needs
   `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `pipeline/.env`.
2. `npx tsx src/curate.ts next --reported` writes a worksheet of the reported
   words, reviewed or not, oldest report first. Each entry has a read-only
   `reports` list and the word's `ipa`. Run the loop as usual. Read every
   report, but judge it: a learner can be wrong. Say in `review.notes` what
   each report led to, or why it changed nothing. A reported pronunciation is
   fixed with `curate.ts ipa`, not in the worksheet.
3. After `apply`, run `npx tsx src/curate.ts resolve <worksheet>`. It marks
   resolved the reports on words that were applied since the worksheet was
   made, with the review's notes. Reports filed after the worksheet was made
   stay open, because they may be about the new text. The learner is not
   told.

## The loop

Run these from `pipeline/` (run `npm ci` there first if `node_modules` is
missing).

1. `npx tsx src/curate.ts status` shows how many words are reviewed, the flagged
   ones, and the most common problems in the rest.
2. `npx tsx src/curate.ts next --count=12` writes a worksheet to
   `pipeline/out/curate/` and prints its path. Words that give the answer away
   come first. Use `--words=derivative,capricious` to pick words by name.
3. Edit the worksheet. For each word:
   - Read `problems`. These are what the fixed checks found in the current
     content. All of them must be gone before you apply.
   - Score the current content on every criterion in the rubric.
   - Rewrite every field that scores under 4. Then score the content as it now
     stands.
   - Fill in `review.scores`, `review.verdict` and `review.notes`.
4. Get a second review (see below). `check` and `apply` refuse a word without
   one.
   `npx tsx src/curate.ts pos <word...>` shows a look-alike's parts of speech
   in WordNet before you use it.
5. `npx tsx src/curate.ts check <worksheet>` runs the checks. It takes several
   worksheets at once, which also checks them against each other. Fix and
   repeat until every word says `ok`. If you change a word's content after the second
   reviewer scored it, clear its `checker.scores` (set them to null) and ask
   again.
6. `npx tsx src/curate.ts apply <worksheet>` writes the record
   (`pipeline/data/content-db.json`), remakes the clips for the changed
   sentences, definitions and hooks in `public/audio`, and exports `src/content/words.json` with
   each clip's URL. It writes nothing if any word fails. The
   clips need the Kokoro env (`pipeline/README.md` > Audio); a dozen words
   take about a minute. Without the env, `apply` warns and skips them.
7. From the repo root, run `npx jest src/lib/content src/content` to check
   the exported file and that every word, sentence, definition and hook has a clip. If the clip
   test fails, run `npx tsx src/run.ts --only=audio`, then `--only=export`,
   from `pipeline/`. CI runs the same test.
8. Commit the record, the words file and `public/audio` together, and list
   the words in the commit message.

## The second review

You cannot judge your own writing fairly. Before `check`, give the worksheet to
a subagent (the Agent tool, `general-purpose`) that did not write it. It fills
in each word's `checker.scores` and `checker.notes`. A word passes only when
both your scores and the second reviewer's are 4 or more, or when you flag it.

On the first batch the second reviewer failed 9 of 13 words that the writer had
scored 4 or 5. The main reason: definitions and wrong answers that matched
Oxford's wording, which a writer does not notice in its own text. Use this
prompt, with the paths filled in:

> You are the independent second reviewer for word entries in a vocabulary app
> for adults studying for tests like the GRE. Another session wrote them. Score
> them honestly and strictly. Read the sections "What the app shows" and "The
> rubric" in `.claude/skills/improve-words/SKILL.md`. Then, for each word in
> `<worksheet>`: do not read the `review` block (the writer's own scores);
> score the 7 criteria from 1 to 5 from the content fields alone; check
> accuracy, that each wrong answer really is the meaning of its look-alike and
> not of the target, that etymologies are true, that related words fit the
> first sense, that examples give a clue in the cloze game, and that no text
> copies Oxford, Merriam-Webster or another commercial dictionary (search the
> web for any phrase that sounds like a stock definition). Write only each
> word's `checker.scores` (keys: sense, definition, plain, examples,
> wrongAnswers, hook, related) and `checker.notes` (what is wrong for every
> score under 4, otherwise the weakest point). Do not edit anything else. Then
> run `npx tsx src/curate.ts check <worksheet>` from `pipeline/` and report a
> table of scores and every note under 4.

When it reports back, fix what it found, clear the `checker` block of each word
you changed, and send those words back to the same subagent (SendMessage) to
score again.

Give the reviewer a blind copy to read. "Do not read the `review` block" is
not enough: on 2026-12-12 two extras reviewers printed the whole worksheet and
saw the writer's scores, so their 20 words were scored again by a fresh
reviewer. Make the copy with this (from `pipeline/`), tell the reviewer to
read only the copy, and have it write its scores into the worksheet with a
script that touches only `checker`:

```
python3 -I -c "import json,sys; d=json.load(open(sys.argv[1])); [w.pop(k,None) for w in d['words'] for k in ('review','checker','problems')]; json.dump(d,open(sys.argv[2],'w'),indent=2,ensure_ascii=False)" <worksheet> <copy>
```

Where to draw the line on copying (agreed on the first batch): a definition,
wrong answer or other sense scores 3 when it reproduces a dictionary's whole
definition word for word or with one word changed, and a search confirms the
source. Short common phrasing that several dictionaries share ("unwilling to take
risks") can score 4 with a note. Fix the 3s; do not chase every 4.

Stop after three review rounds on a word. If it still has a score under 4, flag
it with notes saying what is left, and move on. One exception: when all that
is left is one wrong answer, a fourth round that swaps in a different
look-alike is fine (obtuse on 2026-10-10, puerile on 2026-10-11). If that
fails too, leave the word out of `apply` (move it to its own worksheet) so
it stays unreviewed and comes up again next run; preclude went this way on
2026-10-11.
(On 2026-10-10 obtuse got a fourth round because the round 3 failure was a
one-word slip. If you do this, say so in the word's notes.)

## Big runs

Worksheets of 10 to 15 words work well. For a run of more than about 15 words
(for example "improve 100 more words"), use one writer subagent and one
reviewer subagent per worksheet. On 2026-10-05, 100 words went through this way
in about half an hour, and 15 failed the first review. On 2026-10-10, 100
words took about 20 minutes from writing the worksheets to the last apply; 51
failed the first review, 9 the second, and 1 the third.

1. `npx tsx src/curate.ts next --count=100 --split=8` writes 8 worksheets
   (`worksheet-<time>-a.json` to `-h.json`) and prints their paths.
2. Start one writer subagent per worksheet (the Agent tool, `general-purpose`,
   in the background), all at once, with the writer prompt below.
3. As each writer finishes, start a new reviewer subagent on that worksheet
   with the prompt in "The second review". Do not reuse the writer.
4. When a reviewer reports, fix its findings yourself in the main session. It
   is usually a few wrong answers or a hook, and a short script edit is faster
   than another writer round. Clear the `checker` block of each word you
   changed, add a line to its `review.notes`, and send the changed words back
   to the same reviewer (SendMessage) to score again.
   When a first review fails many words (often 5 to 8 of 12 on new words),
   sending the notes back to that worksheet's own writer (SendMessage) also
   works. It still has the dictionary pages it downloaded. On 2026-10-12
   the writers fixed round 2 this way, and the main session took over from
   round 3.
   If the session hits a usage limit, the running subagents stop mid-task.
   Before resuming them, check that each worksheet is in the state you
   think it is. Most reviewers save a copy before they write, so compare
   the content fields against it. Then resume each agent with SendMessage
   and tell it what state its worksheet is in.
5. Before applying, check all the worksheets together:
   `npx tsx src/curate.ts check <a.json> <b.json> ...`. Checked one at a time,
   two unapplied worksheets can use the same wrong answer without either
   check noticing.
6. Apply the worksheets one at a time as each passes (`apply` takes one
   file). Only the main session runs `apply`, so two runs never write the
   record at once.
   Every `apply`, `ipa` and `extras apply` also exports, and the export reads
   every audio clip. On a busy Mac that takes one to three minutes. To save
   time, put `KOKORO_PYTHON=/nonexistent` in front to skip the audio step,
   then run `npx tsx src/run.ts --only=audio` and `--only=export` once at the
   end. Do not apply while the audio step runs: it holds the whole record in
   memory and writes it when it finishes, which would undo the apply. You can
   also put the `words` lists of several passed worksheets into one worksheet
   file and apply that. The same checks run on every word.
   88 reworded words needed 387 new clips on 2026-12-22. On a busy Mac, run
   the audio step at normal priority with `OMP_NUM_THREADS=2` in front. The
   first try, at low priority with the default thread count, made one clip in
   40 seconds; after both changes it made three. A stopped run keeps the clips
   it finished, so it can be stopped and started again.
7. If another session is changing the record on its own branch, raise this
   branch's counters in `pipeline/data/content-db.json` (every one except
   `words`) to a range nobody else uses before the first `apply`. New rows and
   their clips are named by these ids, so two branches that both count up from
   the same number would clash when they merge.

On 2026-10-17, 100 new words took up to five review rounds; 81 failed the
first review, mostly because no writer had compared against WordUp's
script text (see "Traps found so far").

Web searches are limited to about 200 per turn, shared by every subagent
started in that turn. On 2026-10-11, four writers told to search every text
used them all up, and the reviewers had none left. Do not ask writers to
search everything. Comparing against downloaded dictionary pages works
without searches and catches more: Oxford Learner's, Cambridge, Longman,
Dictionary.com, Vocabulary.com, American Heritage and WordUp
(`https://dictionary.wordup.com.tw/zh-TW/dictionary/<word>`) download with
curl. Merriam-Webster, Collins and Britannica block curl and WebFetch; the
built-in browser can read them. `python3 -I tools/dictionary-defs.py
<word...>` (from `pipeline/`) prints the seven downloadable dictionaries'
definitions for each word, WordUp's script text included. With
`--examples` it prints Oxford's, Cambridge's, Longman's and WordUp's
example sentences instead, for checking example scenes. Pass each word as
its own argument. Tell writers and reviewers about both, and run them
yourself before writing any main-session fix.

`python3 -I tools/copy-check.py <worksheet>` compares every text on a
worksheet with those pages and lists the ones that share a lot of wording.
Run it before and after writing. It compares words, so it misses a copied
frame written with synonyms: on 2026-12-22 the reviewers found 11 such words
that it had not flagged. An empty list is not a pass. `--words=lien,waive`
limits it to some words. It reads extras worksheets too, but skips `origin`,
`hook` and `watchOut`, because the downloaded texts are definitions and
examples. Run it again on every main-session fix: on 2026-12-22 it caught one
of those as well.

For a big run, prepare the reading before you start any writer. On 2026-12-22,
with this preparation, 18 of 88 words failed round 1. Batches without it
failed 39 to 72 percent:

- Run `copy-check.py` on all the worksheets. It also downloads every missing
  page, three at a time per site (about 70 seconds for 360 words).
- For each worksheet, save the output of `dictionary-defs.py` for its words,
  for its look-alikes, and with `--examples` for its words. Tell the writer to
  read those files whole. Make them again for the reviewer, because the
  look-alikes have changed.
- WordUp has no page for some words (arbiter, peruse, ruminate and about 45
  more), so a missing WordUp line is not always a failed download.
- `https://www.yourdictionary.com/<word>` also downloads with curl and carries
  Webster's New World, which no tool here reads. A reviewer found chagrin's
  chicanery option copied from it.

The writer prompt, with the paths filled in:

> You are the writer for one worksheet of word entries in Little Lexicon, a
> vocabulary app for adults studying for tests like the GRE. Your worksheet:
> `<worksheet>`. Read `.claude/skills/improve-words/SKILL.md` in full and
> follow it, including "Traps found so far". For every word: read `problems`,
> score the current content on all 7 criteria, rewrite every field that
> scores under 4, then score the content as it now stands. Fill in
> `review.scores`, `review.verdict` and `review.notes`. Leave the `checker`
> block alone; a separate reviewer fills it in. Do not change `wordId`,
> `headword` or `tier`. Write every definition, wrong answer and other sense
> from scratch in your own words. When one sounds like a stock definition,
> search the web for it in quotes and reword it if it matches a commercial
> dictionary. Then run `npx tsx src/curate.ts check <worksheet>` from
> `pipeline/` and fix every problem except the missing checker scores. Do not
> run `apply`, and do not edit any other file (scratch files go in
> `<scratchpad>/<your batch>/`). When done, reply with a short table: each
> word, its verdict, the fields you changed, and anything you flagged.

## Adding new words

For a request like "add 100 more words". First done on 2026-10-12 (abjure
to venal, word ids 318 to 417), then again the same day (acolyte to wry,
ids 418 to 517; 470 to 481 were held back unused), then on 2026-10-17
(adjudicate to wrest, ids 518 to 617), then on 2026-11-16 (praxis and 20
more, attrition to verdant, ids 618 to 638), then on 2026-12-12 (40 words,
accretion to stringent, ids 639 to 678), then twice on 2026-12-22 (32 words,
categorical to wistful, ids 679 to 710, and 50 words for real-world use,
accrue to windfall, ids 740 to 789), then a third time that day (50 more for
real-world use, altercation to vouch, ids 790 to 839).

1. Pick the words and check each one before it goes in, because a word's id
   is permanent once it is in the record. It must not already be in the
   record (`pipeline/data/content-db.json`, which also holds the retired
   words), and it must be in WordNet (look it up in
   `pipeline/.cache/oewn/entries-<first letter>.json`). A word WordNet
   lacks still gets an id but is never exported.

   Choose by how often the word is used today, not from a GRE list. The
   app wants words that many people do not fully know but still meet in
   real reading. `python3 pipeline/tools/word-frequency.py` gives each
   word's modern frequency (all inflections) and its Google Books trend
   since 1900. The second run used these cutoffs:
   - 0.3 to 4 uses per million words. The taught list's middle word is at
     0.5 and nine in ten are under about 2. Under 0.15 and fading is the
     retirement rule (see "26 rare and fading words retired" in
     PROGRESS.md).
   - A trend of about 0.6 or more, unless the word is plainly current
     (demagogue 0.56 and parochial 0.47 were kept: they were heavily used
     around 1900).
   - Then judgment: drop words most adults know precisely (jubilant,
     timid) and near-copies of a taught word (contrition next to contrite,
     presage next to portend).
   - Treat the frequency of a name or brand with care (cavalier, craven,
     aegis). The frequency data includes film subtitles and social media,
     so characters and titles count too: credence (a Fantastic Beasts
     character), gambit (The Queen's Gambit), specter, juggernaut, motley
     and praxis (the Praxis teacher exams).
   - Avoid words whose meaning is disputed today (bemused, enormity): the
     app shows one first sense, so either choice misleads.

   When the request asks for words that are useful in the real world, look
   for words an adult meets in contracts, bills, news, medicine and work
   (accrue, lien, waive, benign, prognosis). These run more frequent than
   literary words. On 2026-12-22 five of the 50 were kept above the band
   (proxy 6.6, waive 5.5, contingent 5.2, susceptible 4.7, collateral 4.6),
   because many adults meet them without being sure what they mean.

   Start from two or three times as many candidates as you need. On the
   second run, about 1,000 candidates gave 650 in the band. Literary words
   mostly fall under 0.3: on 2026-11-16 only 15 of 147 (hagiography,
   jejune, sinecure and the like) were in the band, while 129 of 169 words
   from news and essays were. Have a subagent check the shortlist against
   these rules before the words go in; it swapped 5 of 100, and 4 of 21 on
   2026-11-16. Give it each word's parts of speech in the prompt: a checker
   that opened the WordNet entry files timed out twice.
   If another session may be adding words at the same time (look for sibling
   worktrees with changes to `pipeline/data/content-db.json`), raise the
   `counters` in `content-db.json` before step 3, so the two sessions never
   give one id to two words. Ids are permanent, and gaps are fine. On
   2026-12-22 this left 679 to 739 for the other session, which used 679 to
   710. The session that
   merges second joins the two records by id, runs `words` again for the
   tiers, runs `curate.ts status` to find repeated options, and exports.
   To join them, compare both records with the commit they split from, table
   by table, matching rows by `id` (clips by `path`). Take the other branch's
   record, add this branch's new rows and changed fields, and keep the higher
   of each counter. Stop if both branches changed the same field. Git cannot
   do this: it reported a conflict in the record on 2026-12-22, and the join
   had none.
2. Add the words to the seed file as a dated section above the "messy
   entries" section.
3. From `pipeline/`, run `npx tsx src/run.ts --only=words`, then
   `--only=senses`. Both are free (Datamuse and WordNet). Do not run the
   `generate` stage; with no API key it skips itself. `words` looks up on
   Datamuse only the words the record does not have yet: 14 seconds for 40
   new words on 2026-12-12. A run that looks up the whole list takes longer
   (16.5 minutes for 626 words on 2026-11-16), so run it in the background.
4. `words` re-tiers the whole list into five equal groups, so some existing
   words move one tier (55 of 291 on 2026-10-12). That is expected. The
   level picker's sample words are checked by
   `src/features/onboarding/levels.test.ts`; run it after export.
5. The new words come out with only WordNet's definition, other senses,
   examples and synonyms. `next` puts unreviewed words first, so run "Big
   runs" as usual. Tell the writers the words are new, so they write plain,
   examples, wrong answers and hook from scratch, and check WordNet's first
   sense (acerbic, acumen, anodyne, demur, mordant, exhort, foible, lambaste,
   ossify, peripatetic and rapacious all led with the wrong one).
6. Have each writer also write its words' pronunciations to a
   `headword<TAB>/ipa/` file in the scratchpad, and each reviewer check them.
   Then run `curate.ts ipa` on all of them at once (see "Pronunciation").
7. `apply`, `ipa` and `extras apply` each remake clips, and each later step
   makes some of them stale again. For new words, put
   `KOKORO_PYTHON=/nonexistent` in front of those commands to skip the audio
   step, then run `npx tsx src/run.ts --only=audio` and `--only=export` once
   at the end. Or run the audio once in the background as soon as the main
   worksheets are applied, while the extras are written and reviewed, and
   again after the extras for the few clips that changed (15 on 2026-12-22,
   against 369 in the first run). Do not run any `apply` while audio runs:
   both write the record.
   The audio stage starts one Kokoro process. To use more of the Mac, set
   `KOKORO_PYTHON` to a small shell script that splits the job file (its last
   argument, a JSON list) into three, runs the real Python on each part at
   the same time, and fails if any part fails. That made 369 clips in 12
   minutes on 2026-12-22.

A new word that still fails after the last review round cannot be left out
of `apply` the way an existing word can: it would ship with only WordNet's
text. Flag it and apply it instead, with notes saying what is left
(assiduous on 2026-10-12, one weak wrong answer).

The words file only gets the new words' full content as each worksheet is
applied. Do not commit until every worksheet is applied, or the app ships
words with no plain definition or wrong answers.

## Traps found so far

The second reviewer has failed entries for these reasons. Check for them
before handing a worksheet over.

- **Copied wording, mostly in wrong answers.** Models write stock definitions
  without noticing. Reviewers confirmed copies of Oxford, Oxford Learner's,
  Longman, Cambridge, Collins COBUILD, Merriam-Webster Learner's and
  Vocabulary.com, usually whole definitions with one or two words changed.
  The look-alikes' definitions (massive, salacious, contingent, enunciate,
  append, disbar, deface) were copied more often than the target words'.
  On 2026-10-10, 51 of 100 words failed the first review, and about 35 of
  those failures involved copied wording, again mostly in wrong answers. New sources that run: WordUp (dictionary.wordup.com.tw, a
  learner's dictionary the reviewers matched often), Dictionary.com and its
  Random House text, Webster's New World, American Heritage and Britannica.
  A writer's search for its own text catches about half of these, so expect
  the reviewer to find the rest. On 2026-10-11, 32 of 60 words failed the
  first review, mostly on copied wording, again mostly in wrong answers.
  WordUp was matched most. New sources that run: Britannica Learner's,
  Wordsmyth, Wordiyo and the Word Smart test-prep book. My own fixes in the
  main session were caught copying too (include, pedantic), so a fix needs
  the same care as a first draft.
- **Copying the reviewer's suggested fix.** A reviewer's note often ends with
  "for example ...". If you paste that sentence in, the same reviewer then
  scores its own writing, and its suggestion can itself follow a dictionary
  (the morose suggestion opened with Merriam-Webster's "sullen and gloomy").
  Write the fix in your own words. If you did use a suggestion, give that
  text to a fresh subagent to check.
- **A wrong answer near the word's own other sense.** compute sits next to
  impute's accounting sense ("assign a value by estimating"), and augment
  next to foment's "build up". Read the other senses before choosing
  look-alikes.
- **An other sense that is a confusable word's meaning.** exacerbate kept
  "make a person more annoyed", which is exasperate. Like enervate above,
  it teaches the mix-up.
- **Look-alikes that share only an ending.** comical, criminal and cynical
  for inimical; circular, singular and muscular for insular; verbose and
  porous for morose. They tempt nobody. Prefer words that share the start or
  the root (insolent, insubordinate and insufferable for insular).
- **Wrong answers of the wrong kind.** For a person noun (iconoclast), a bone
  cell or a computer icon is ruled out at once. For an abstract noun
  (harangue), a dessert or a greenhouse is too.
- **A wrong answer that names its look-alike.** "So plentiful that it
  overflows, as with profuse apologies" tells the learner it defines
  profuse. The checks now reject this.
- **Options in a different form from the definition.** debunk's wrong
  answers began "To debark ...", "To debase ..." while its definition began
  "Prove that ...". The quiz shows 3 of them beside the definition, so the
  one option without "To" was the answer. The checks now require every
  wrong answer to start the way the definition does.
- **WordNet senses that are the classic misreading.** WordNet gives enervate
  the sense "disturb the composure of", which is the very mistake tests use
  the word to catch. Drop senses like this.
- **A rare or technical first sense.** WordNet led with articulate "provide
  with a joint", aggrandize "add details to", convoluted "rolled
  lengthwise" and buttress the noun. Move the meaning a learner needs to the
  front and keep the old one as an other sense when it is still useful.
- **False roots and sound-alikes in hooks.** Sagacious does not come from
  sage (it is Latin sagax, "keen-scented"). Cajole does not sound like
  jolly. English salute never meant "wish good health" (the Latin greeting
  did). Check every root; for a sound-alike, check that it really sounds
  alike.
- **Related words from another sense.** debacle had "rout" (a military
  defeat), and deference had "esteem" and "regard" (admiration, not
  yielding). An antonym built on the word (ambiguous and "unambiguous")
  gives the answer away in the antonym game.
- **Examples with no clue.** "Such boorish behavior has no place in a
  professional workplace." fits rude, loud or lazy just as well. Show the
  behavior, so the blank can only be the word.
- **Examples that use another sense.** inundate had two flood examples
  under an "overwhelm" definition, inimical a "hostile" example under
  "harmful", and obstinate a stain example under "stubborn". Every example
  must show the first sense.
- **Other senses that repeat the first.** credulous had "showing a lack of
  judgment or experience" next to "disposed to believe on little evidence".
- **Wrong answers of the wrong kind.** A look-alike can share the part of
  speech and still be ruled out at a glance. reprobate (a person) had
  probate (a court process) and prattle (talk) had paddle (a boat oar).
  Match the kind of thing too: a person for a person, a kind of talk for a
  kind of talk.
- **Look-alikes that share only an ending or a letter or two.** acrobat
  (reprobate), exotic and chaotic (quixotic), squalid and stellar (stolid)
  tempt nobody. stolid was missing solid, the look-alike learners actually
  confuse it with. Prefer a shared root, prefix or sound.
- **An example where a wrong answer fits the blank.** remonstrate's
  "gathered outside headquarters to remonstrate against the wage cuts"
  reads better with demonstrate, which was one of its wrong answers. Check
  each example against the word's own wrong answers. On 2026-11-16 it
  caught two new words: unflattering fit "unfettered rants" and
  incessant fit "incessant insults". timid nearly fit two of tepid's
  blanks too.
- **WordNet first senses that belong to another word.** pugnacious came
  through as "tough and callous by virtue of experience" (hard-bitten's
  meaning), and every example followed it. savant led with "initiate".
  Read the first sense against what the word means before keeping it.
- **A rewrite that keeps the old frame.** On 2026-10-11 puerile's
  puritanical option and preclude's include option failed three rounds in
  a row: each rewrite kept the dictionary's structure with new words. After
  two failed rewrites of one wrong answer, swap in a different look-alike
  instead of rewording again, and describe it from an angle dictionaries do
  not use. preclude's replacement, prescribe, still followed Longman
  ("say what medicine or treatment a sick person should have") because it
  described the same act the same way.
- **Wrong answers that stand out by style.** On 2026-10-11 the writers were
  told to describe look-alikes "through a concrete case" to keep away from
  dictionary wording. The wrong answers came back with "like ..." pictures
  ("Savage and eager to cause pain, like a dog that bites without warning")
  while the correct option was a bare WordNet definition, so the right answer
  could be picked by style alone. Keep wrong answers plain and the same
  length and style as `definition`.
- **Junk text from older generation passes.** disseminate's hook ended in
  markup and invisible characters. The checks now reject code symbols,
  brackets, braces and invisible characters.
- **A word's own meaning used as its wrong answer.** unctuous had "covered
  in oil" (its own oily sense), umbrage had tree shade, and vex had "puzzle
  someone". Read every wrong answer against all of the word's senses, not
  only the first.
- **Other senses that are another word's meaning.** vacillate kept
  "Move or sway in a rising and falling or wavelike pattern", which is the
  meaning of undulate. Other senses become fallback wrong answers, so this
  one could have been shown as a wrong answer for undulate when it is right.
  The same goes for a sense you add: on 2026-11-30 "connive at" (turn a
  blind eye to wrongdoing) was left out because it sits close to condone's
  definition, and sublime's new "utter" sense failed while it said
  "unruffled", which read like insouciant and sanguine. Before adding a
  sense, look for words in the record whose definitions it could match.
- **WordNet text is not always safe for wrong answers.** On 2026-10-12 a
  writer switched many wrong answers to WordNet's glosses to avoid copying.
  The reviewer found that several WordNet glosses themselves track Random
  House or American Heritage (conjure, accretion, cavalcade, anomaly,
  anomalous, insidious, arduous). The terse glosses also made the correct
  option, written in full prose, stand out by length (arcane). Check WordNet
  text like any other, and keep every option for a word in one style.
- **The main session's quick fixes copy too.** On 2026-10-12 three of my
  replacement wrong answers followed a dictionary (viscous followed WordUp,
  culpability WordUp, detonate Oxford). What worked: download the new
  look-alike's pages with a reviewer's fetch script and read them before
  writing the option, then write from an angle they do not use (vitrified
  as fired clay, not "turned into glass").
- **A look-alike only one letter away from the target's own other sense.**
  fecund's rubicund ("red-faced") sat beside florid's red-face other sense.
  The reviewer judged it safe: fallback wrong answers come from other words'
  senses, not from their wrong answers, so neither could be marked wrong
  when right. Worth a look, not a rule.
- **Hooks that rest on spelling the ear never hears.** surmise "starts with
  the letters of sure" (it does not), and cabal "starts with cab" (said
  kuh-BAHL). Both failed on 2026-10-12. Check a sound-alike by saying the
  word aloud.
- **Popular etymology myths.** cabal's first hook told the story that
  Charles II's ministers' initials made the word. The word is older, from
  French cabale. Check origin stories that sound too neat.
- **A look-alike that is one of the target's own older or informal
  meanings.** untoward once meant unruly, so wayward was defensible;
  cavalier as a noun is a gallant gentleman, so chivalrous was; welter is
  informal for a welterweight boxer. Read the full entry in two or three
  dictionaries, not only WordNet, before choosing look-alikes.
- **Replacement look-alikes picked in a hurry.** When writers swapped a
  failed look-alike, several new ones shared only a letter or two (weld,
  welcome, harpoon) or were the wrong kind of thing. Choose the
  replacement by the same rules as the first set.

- **WordUp's text is inside `<script>` tags.** WordUp puts its
  definitions, usage notes and example sentences in script data. On
  2026-10-17 every writer's text extraction stripped scripts, so none of
  them compared against WordUp, and 81 of 100 new words failed the first
  review, many on WordUp matches. Keep the script contents when you
  extract a WordUp page (`tools/dictionary-defs.py` does).
- **Example scenes retold from a dictionary.** Reviewers failed examples
  that kept a dictionary's example scene with new words: a landlord
  raising rent (foist), a retired judge settling a builders' dispute
  (adjudicate), a car skidding across lanes (careen), a company polishing
  its image (burnish). Read the dictionaries' examples, WordUp's
  included, and pick a different situation.
- **Reusing another word's option for the same look-alike.** Writers
  borrowed the record's wording: vicarious on visceral was vitriolic's
  option with one comma removed, and cogitate, intermittent, lucid,
  moratorium, missionary, panorama, benighted and nepotism nearly
  repeated older options. A learner then sees the same wrong answer
  under two words. `check` now ignores case and punctuation and rejects
  an option that shares half its content words with another word's
  option for the same look-alike. The 38 older pairs were fixed on
  2026-10-19, and `status` now lists any pair that remains. Two options
  for one look-alike will always mean the same thing; that is allowed.
  Only near-identical wording fails, so tell reviewers this.
- **Dropping beats a third rewording.** On 2026-10-17 the main session's
  own rewrites failed six times (metamorphose, cogitate, modify,
  nepotism, skepticism, a landlord example), each by keeping a
  dictionary's frame. When a word still has 4 other options, drop the
  failed one. When it has only 4, swap in a look-alike whose
  dictionaries you have read first.

- **Touching an older word means reviewing all of it again.** On
  2026-10-19, 33 older words went on worksheets only to fix near-repeat
  options. The second reviewer failed 29 of them in the first round, almost
  all on older options that follow WordUp, Cambridge or Oxford. Those
  options were reviewed before WordUp's script text was readable (see
  above), so earlier reviewers could not catch them. Plan for two or three
  rounds on any older word you put on a worksheet, even for a one-option
  change.
- **A dropped option can leave weak look-alikes.** Dropping the repeated
  option left cogent, efficacy, esoteric, fallacious and inimical with two
  look-alikes that share only an ending (pungent and indigent on cogent).
  Before dropping, check that the 4 options left still tempt. If they do
  not, bring the dropped look-alike back with new wording instead.
- **`tools/dictionary-defs.py` showed no real Dictionary.com text before
  2026-10-19.** Its pattern matched a site-wide line ("deserving respect or
  admiration") on every page. Text checked against it before then was not
  compared with Dictionary.com or the Collins text it carries.

- **A main-session fix that swaps a list item by item.** On 2026-10-23
  engender's round 3 definition, "Act as the seed of a feeling, attitude
  or condition", kept WordUp's "a feeling, attitude, or situation" with
  one word changed. A list of three kinds of thing is a frame too. Drop
  the list or cut it to a different pair.
- **What counts as a shared frame.** Reviewers differ on this. On
  2026-10-23 one reviewer failed "to become less strong, or make
  something do that" because Longman uses it, though every dictionary
  frames abate that way. Tell reviewers the line: text that three or more
  dictionaries share as the plain meaning scores 4 with a note; only one
  dictionary's own frame, list or detail scores 3.
- **A look-alike that reads as the antonym.** sympathy on apathy and
  confident on diffident (as an antonym) can be ruled out because they
  are the opposite feeling. Choose look-alikes whose meaning is unrelated,
  not opposite.
- **A look-alike that shares the target's whole subject.** assiduous on
  arduous (both about long, hard effort) and euphony next to a hook that
  glosses euphemism as "good-sounding words" sit too close. Check the hook
  and every example against each new look-alike.
- **Older examples can be wrong in fact.** desiccate had "Museum staff
  desiccate insect specimens before pinning them" (dried insects shatter,
  so they are pinned fresh or relaxed first), and conundrum's corundum was
  "ground into emery" (emery is a rock that contains corundum).
- **A hook that points at a wrong answer.** rancorous's hook named
  rancid, remonstrate's named demonstrate, and proclivity's hook explained
  the word through a downhill slope, which is what declivity (one of its
  wrong answers) means. A learner who remembers the hook then picks the
  wrong option. Read each hook against the word's look-alikes.
- **Reading only part of the dictionary output.** On 2026-10-23 two
  main-session fixes copied text that sat past the end of a line the
  main session had cut short (`head`, and the tool's own 220-character
  limit, now 400). Read the whole output for a look-alike before writing
  its option.
- **A look-alike with a minor sense that matches the target.** brisk is
  usually about pace, but AHD and Dictionary.com also give it "curt", so
  it fit three of brusque's example blanks even though its option used the
  pace sense. Read every sense of a new look-alike, not only the one you
  plan to write.
- **An option that defines another part of speech.** sanguine's saline
  option described saline solution (the noun), though the look-alike was
  the adjective. `check` verifies the look-alike's part of speech, not the
  option's. Define the sense that matches the target's part of speech.
- **Two look-alikes that mean the same thing.** lucid and limpid on languid
  both meant "clear", so a learner could rule out both at once. Give each
  option a different meaning.
- **A fact check the dictionaries would have settled.** On 2026-12-12
  endemic's anemic option said "short of iron in the blood" (anemia is too
  few healthy red blood cells; low iron is one cause), and antecedent's
  emoji example left the hyphen out of the 1980s smiley. Check the facts in
  options and examples, not only the wording.
- **A plain definition that can be read backwards.** endemic's "never really
  going away in a particular place, as some diseases and problems do" seems
  to say that some diseases do go away. Read a trailing "as ... do" against
  the negative before it.
- **No example with the plain form of the word.** The "Pick the missing
  word" game only uses sentences whose blank is the headword itself
  (`clozeChoiceExamples` in `src/features/games/optionPool.ts`). On
  2026-12-22 curtail, desecrate and embolden had only inflected examples
  ("curtailed", "desecrating"), so that game could never show them. 35 other
  words had the same gap, and each got one more example the same day. `check`
  now rejects a word without one, and an app test lists any that ship.
- **Two new words that fit each other's blanks.** That game also takes its
  wrong options from the other taught words. In one batch, sully fit
  desecrate's temple example, and perpetuate and entrench fit each other's.
  The game leaves out a word that shares a synonym or antonym with the
  answer, so give such a pair one true shared word (sully and desecrate both
  list defile; perpetuate and entrench both list uproot).
- **A blank that another taught word fits.** The same game can offer any of the
  taught words of that part of speech. Of 35 examples written for it on
  2026-12-22, 7 failed because another word fit: quell for alleviate, eviscerate
  for lambaste and debase, dissemble for connive, beguile for regale, sully for
  roil, and accrue and wrest for glean. Read each new sentence against the whole
  list, and count every sense of the other word, including ones the app does
  not teach (critics eviscerate a film). A detail that only the answer explains
  fixes most of them.
- **An option that retells a dictionary's example.** gaffe's guffaw option,
  "A laugh so loud that people three tables away look up", matched no
  definition but retold a WordUp example sentence. Run
  `tools/dictionary-defs.py --examples` on the look-alikes too, not only on
  the headwords.
- **A reworded other sense loses its extras.** `apply` matches an other sense
  by its exact text. Reword one and it becomes a new sense with no plain
  definition, tone label or "Also means" flag, so it vanishes from the word's
  card. `apply` lists what it dropped. Put back each one that still fits the
  new wording, and leave out any whose meaning changed (attenuate on
  2026-12-22).
- **An example that contradicts the definition.** acquiesce means giving in
  without objecting, but its first example had a landlord give in "after weeks
  of arguing". Read each example against `definition` and `plain`, which the
  learner sees on the same card.
- **A true-sounding detail that is wrong for the look-alike.** consummate's
  summary option said "with no chance to appeal". Summary means done without
  the usual steps, and summary judgments can be appealed. trope's example
  blamed the butler in mystery novels, where the butler was rarely guilty.
- **A plain definition that describes the word instead of its meaning.**
  erstwhile's "Naming what a person or thing used to be" says what the word
  does in a phrase. Test it: put the plain definition in place of the word in
  an example, and see if the sentence still makes sense.
  The next try, "From an earlier time, not the present one", failed too. That
  is bygone: an erstwhile captain is still here, and only the job is over.
  Ask what exactly has ended, changed or been left out.
- **Options that share one sentence frame.** On 2026-12-22 four of
  amicable's five options read "So ... that ...", while its definition did
  not, so the definition stood out. Vary the frames within a word.
- **A definition much longer than its options.** redact's definition was 91
  characters and its options 48 to 58, so the right answer could be picked
  by length. Keep the definition near the length of its options, and give
  either/or pairs and trailing clauses to both or to neither.
- **An option that is the target's opposite.** shortfall on windfall, a gap
  in money against a gain in money. The rubric bars antonyms, and a
  look-alike can be one.
- **An option that describes the wrong side of the word.** conducive's
  conclusive option described a claim that has been proven ("so well
  supported by the evidence that ..."). Conclusive evidence does the
  proving. Test the option on the look-alike's most common phrase.
- **A first sense that is too narrow.** benign covered only growths and
  health, though the word is used for anything harmless. stipend said "every
  month or term", which shut out weekly pay. Test the definition against
  every example and against the word's other common uses.
- **Money, law and medicine that do not add up.** accrue's example said that
  paying a car loan off one month early "saves real money" (it saves a few
  dollars). insolvent's figures showed little cash, not insolvency.
  discretionary's example got the US airline refund rule wrong. Work out the
  numbers and look up the rule, or write a scene that needs neither.
- **An example where a set phrase wants another word.** "the hikers' last
  recourse" stands where people say "last resort", and resort was in the
  word's own synonyms. Say the sentence with each synonym in the blank.
- **A blank that a near-synonym always fits.** superfluous and gratuitous fit
  every scene written for frivolous, and cavalier fit presumptuous. When a
  second rewrite fails for this reason, add one related word that both truly
  share: the game then never offers the other word. frivolous now lists
  "necessary" as an antonym, and presumptuous lists "high-handed".
- **Using the article before the blank.** The missing-word game only offers
  words that take the same article. "charged an exorbitant $40" rules out
  lucrative and farcical, and "a presumptuous move" rules out audacious.
  Choose the article on purpose when a rival word starts with the other kind
  of sound.
- **A fix that keeps the old scene.** exorbitant's second example moved a
  dictionary's overpriced water from one place to another, and it still
  matched. A new place or price is not a new example. Start from a different
  situation.
- **An example that fits the opposite cause.** lax's example had staff sharing
  one login. Rules that are too strict lead to that as well. Ask whether the
  opposite of the word would explain the scene too.
- **A result that does not show the state of mind.** "wrote down a tentative
  diagnosis and changed it after the X-ray" shows only that the diagnosis was
  wrong, so dubious and cursory fit. Show that the person knew it was not
  final at the time.
- **A pronoun that points to the wrong person.** In regimen's example "her"
  could only be the doctor, not the patient. Name the person instead.
- **A detail that goes out of date.** cohort's example named the class that
  started in the fall of 2022 as if it were new. Use a date only when the
  sentence stays true later.
- **Stale `problems` lists.** A worksheet's `problems` is written when the
  worksheet is made and is not updated. Reviewers kept reporting old
  "like ..." problems that a writer had already fixed. `check` is the
  current list.

## Pronunciation

Pronunciation (`ipa`) is not part of the rubric or the worksheet. It shows
under the headword on the new-word card, the browse list and the reveals.
Every word uses one style: broad General American, as in an American
learner's dictionary. Use "r" (not "ɹ"), "ɝ" in a stressed syllable and "ɚ"
in an unstressed one, "oʊ", "əl" and "ən" for syllabic l and n, and "ˈ" and
"ˌ" for stress. No syllable dots, length marks, tie bars or British forms.
Match the part of speech: adulterate the verb ends in /-ˌreɪt/, the
adjective in /-rət/.

To change pronunciations, write a file of `headword<TAB>/ipa/` lines and run
`npx tsx src/curate.ts ipa <file>` from `pipeline/`. It checks each one
against the style, sets it and the syllable count, remakes the clips of the
changed words (they pin each word's IPA), and exports. `status`
lists any word whose pronunciation is missing or off style. All 317 were
rewritten on 2026-10-11 and checked by a second reviewer. Have a second
reviewer check new ones too.

## What the app shows

Score with these screens in mind:

| Field | Where it appears |
| --- | --- |
| `plain` | New-word card, browse list, answer reveal, and the prompt of "which word means...". |
| `definition` | The correct option of "what does this word mean?", beside 3 wrong answers. Also the fallback when `plain` is empty. |
| `examples` | The first one on the new-word card and in reveals. Any one in the cloze game, with the word blanked out. |
| `wrongAnswers` | The 3 wrong options of "what does this word mean?". |
| `hook` | Under "Memory hook" on the new-word card and in the browse list. |
| `synonyms`, `antonyms` | Correct options in the synonym and antonym games. |

Learners are adults studying for tests like the GRE.

## The rubric

Score every criterion from 1 to 5:

- 5: as good as a published learner's dictionary or test-prep book.
- 4: good. Small style nits at most.
- 3: usable, but a careful editor would change it.
- 2: confusing or misleading.
- 1: wrong.

An entry is done when every score is 4 or 5. The verdict is:

- `pass`: you changed nothing, and every score is 4 or more.
- `fixed`: you changed something, and every score is now 4 or more.
- `flagged`: something still scores under 4 and you could not fix it. Say what
  and why in `notes`. Flagged words show in `status` for a person to decide.

### sense

The first sense is the meaning an advanced learner most needs, and the other
senses are clean.

- Low: WordNet's first sense is technical or rare. "derivative" came through as
  the calculus noun. The test meaning is the adjective, "imitative of someone
  else's work; not original".
- Fix: rewrite `definition` for the right sense. If that changes the part of
  speech, change `partOfSpeech` too. `apply` then drops the word's other senses,
  because they belong to the old part of speech. Rewrite the examples, wrong
  answers and related words to match.
- `otherSenses` lists the word's other definitions. They are not shown on most
  screens, but their text becomes a fallback wrong answer for other words. Keep
  at most 3. Each must be a different meaning from the first sense and from each
  other, with the same part of speech, and must not name the word ("Aesthetically
  pleasing." does). WordNet often lists near copies ("A natural inclination." next
  to "An inclination to do something."); drop them. If you rewrite the first
  sense to a different meaning, keep the old meaning as an other sense when it is
  still useful (catalyst kept its chemistry meaning).

### definition

An accurate dictionary-style definition of that sense, in one sentence.

- It must not use the word or a form of it. The checks enforce this.
- Low: circular ("Relating to or dealing with the subject of aesthetics") or
  too thin to tell the word apart ("Changeable." for capricious).
- Keep WordNet's text when it scores 4 or more. It is licensed (CC BY 4.0) and
  credited in the app.
- Never copy from Merriam-Webster, Oxford or other commercial dictionaries.
  Models reproduce their stock definitions without noticing ("Concerned with
  beauty or the appreciation of beauty" is Oxford's, word for word), so write
  each definition from scratch in your own phrasing, and expect the second
  reviewer to search for matches. This applies to wrong answers and other
  senses too. Text from the Gemini pass may already contain copied phrases.

### plain

The same meaning in everyday words, for someone meeting the word for the first
time.

- One sentence of about 20 words or fewer.
- No harder word than the one it explains.
- It must not name the word. The "which word means" question shows it as the
  prompt, so naming the word gives the answer away. The checks enforce this.
- Good: "Using very few words to get a point across." (laconic)
- Low: "Capricious describes someone or something that changes very quickly."
  It names the word.

### examples

3 to 5 full sentences that show the meaning.

- Each one is a natural sentence an educated writer would use. The context
  should make the meaning guessable, because the cloze game blanks the word
  out.
- Vary the situations. Avoid five sentences about scientists or politicians.
- Use the word correctly for its part of speech. `cloze` must be the word
  exactly as written in that sentence ("abated", not "abate").
- At least one example uses the word in its plain form, exactly as the
  headword is written. The missing-word game with options needs one. The
  checks enforce this.
- WordNet's examples are often fragments ("Trenchant criticism"). Rewrite them
  as sentences or drop them.
- Good: "Once the storm abated, the ferries started running again."
- Low: "The scientist gathered empirical data to support her revolutionary
  hypothesis." It is generic, and the word could be swapped for many others.

### wrongAnswers

4 to 6 wrong options for "what does this word mean?". Each should tempt someone
who half knows the word.

- Each one is the real meaning of a real look-alike word. A look-alike shares
  sound, spelling, a prefix or a root with the target. Put that word in
  `lookalike` in its base form.
- The look-alike must have the same part of speech as the target, so grammar
  cannot rule it out. The checks verify this against WordNet.
- Write the meaning in the style and length of `definition`, starting with a
  capital letter and ending with a period.
- No meaning may be close to the target's real meaning, in any of its senses.
- No antonyms of the target, no jokes, no absurd options.
- No wrong answer may appear for two different words. The checks enforce this
  across the whole word list.
- Good, for abate: abet ("Help or encourage someone to do wrong."), abdicate,
  abase, abrade.
- Low, for capricious: "Related to the study of capybaras and similar rodents."
  Nobody would pick it.

### hook

A memory aid in one or two sentences.

- Name a part of the word that sounds like a common English word, or a real
  Latin or Greek root. Say how that part connects to the meaning.
- It must name the word. The checks enforce this.
- Use only true etymology. If you are not sure of a root, use a sound-alike
  instead.
- Spell every word correctly. Do not misspell a word to make it sound alike.
- Good: "Capricious comes from caprice, a sudden change of mind."
- Good: "Aberrant contains err: aberrant behavior errs from the normal path."
- Low: "Think of a heavy storm that begins to abate." It only uses the word.
- Low: "You-be-quitters because ubiquitous things are everywhere you quit
  looking for them." It makes no sense.

### related

Synonyms and antonyms for the first sense.

- At most 6 of each. Each must be a real word (WordNet) that a learner would
  know or want to know.
- Remove words that belong to another sense, and rare or archaic ones
  ("misbegot").
- No antonyms is fine when the word has no clear opposite.
- Nothing offensive. The checks block a list of slurs and vulgar words.

## Rules

- Never change `wordId` or `headword`. Saved progress points at word ids, and
  `apply` refuses a worksheet whose ids and words do not match.
- House style (CLAUDE.md): no em dashes, plain words, no hype. The checks reject
  em dashes.
- Do not change the rubric quietly. If the criteria change, bump
  `RUBRIC_VERSION` in `pipeline/src/lib/curate.ts`. Every word then counts as
  unreviewed again. Say why in PROGRESS.md.
- Every review is kept in the record (`reviews`), with its scores, the fields it
  changed and the notes. The next session reads them through `status`.
- The extras rubric has its own version, `EXTRAS_RUBRIC_VERSION` in
  `pipeline/src/lib/extras.ts`. Bump it, not `RUBRIC_VERSION`, when the extras
  criteria change.

## Extras

Extras are the parts of an entry that help a learner remember and use a word
beyond its meaning: where it comes from, the roots it shares with other words
in the list, its tone, a warning about a common mix-up, the words it usually
goes with, and other meanings worth knowing. They are written and reviewed on
their own worksheets, with their own rubric and second review, so this work
never reopens a word's main review. (An older word on a main worksheet has to
be reviewed again in full: 29 of 33 such words failed the first round on
2026-10-19.)

An extras review is stored in the record's `reviews` with `rubric: "extras"`.
`status`, `next`, `check`, `apply` and `resolve` ignore extras reviews, and the
`extras` commands ignore main reviews: a word with only an extras review is
still unreviewed on the main rubric, and the other way round.

### What each field is, and where the app will show it

The screens for these fields are being built. Write for these places:

| Worksheet field | Record | Words file | Shown as |
| --- | --- | --- | --- |
| `origin` | `words.etymology` | `etymology` | An "Origin" line on the word's card. |
| `roots` | `words.roots` | `roots` | Links to the other words in the list that share a root (prolific and proliferate share Latin proles). Not shown as text. |
| `register` and each other sense's `register` | `senses.register` | `senses[].register` | A small tone label next to the definition (disapproving, formal ...). |
| `watchOut` | `words.watch_out` | `watchOut` | A "Watch out" note under the definition. |
| `pairings` | `words.pairings` | `pairings` | A short list of common pairings ("fever abates"). |
| each other sense's `alsoMeans` and `plain` | `senses.also_means`, `senses.plain_language_definition` | `senses[].alsoMeans`, `senses[].plainLanguageDefinition` | Under "Also means", below the first definition: the plain definition only. |
| `hook` | `mnemonics` | `mnemonics` | The memory hook, as on the main worksheet. |

The words file format went to 2 when these fields were added. Once any word
has an origin, the export adds a credit line for Wiktionary to the words
file's `attribution`, which Settings shows with the other credits.

### Commands

Run these from `pipeline/`.

- `npx tsx src/curate.ts extras status` counts the words with an extras
  review (and their verdicts), with an origin, roots, each tone label, a
  watch-out note, pairings, and the senses shown under Also means. It lists the
  flagged words and the roots that link two or more words.
- `npx tsx src/curate.ts extras next --count=12` writes
  `out/curate/extras-<time>.json` with the next words that have no extras
  review, in record order. `--split=K` writes K worksheets for a big run, and
  `--words=abate,insular` picks words by name.
- `npx tsx src/curate.ts extras check <worksheet...>` runs the fixed checks
  below and the verdict rules. With several worksheets it also lists each
  root they use with every word that has it, so a shared root is spelled the
  same way everywhere.
- `npx tsx src/curate.ts extras apply <worksheet>` writes the worksheet into
  the record and adds the reviews, then remakes the clips the changes made
  stale (a new plain definition on an other sense changes its definition
  clip; a corrected hook changes its clip) and exports the words file, the
  same step `apply` runs. It writes nothing if any word fails.

Each worksheet entry shows, read-only: `wordId`, `headword`, `tier`,
`partOfSpeech`, `ipa`, `definition`, `plain`, `examples`, `synonyms` and
`antonyms`. The editable fields are `origin` (empty at first), `roots`,
`register` (the first sense's tone), `watchOut` (a string or null),
`pairings`, `hook`, and `otherSenses`, a list of `{ senseId, definition, plain,
register, alsoMeans }`. An other sense's `definition` is read-only: other words
use it as a fallback wrong answer. If an other sense is wrong or repeats the
first, say so in `review.notes` and fix it on a main worksheet. `review` and
`checker` work as on the main worksheet, with the criteria `origin`, `hook`,
`tone`, `watchOut`, `pairings` and `alsoMeans`.

### The tools

Both are free and need no key or web search. Run them from `pipeline/` and
pass each word as its own argument.

- `python3 -I tools/etymology.py abate supercilious` prints the English
  etymology sections of each word's Wiktionary page as readable text, such as
  `From Latin prōlificus, from prōlēs ("offspring") + -ficus ("making")`, with
  the parts of speech each section covers. Greek words get a transliteration
  in the form used for roots. When Wiktionary hedges ("possibly",
  "uncertain"), it prints a note. Templates it cannot read are listed, so you
  can open the page for those. Pages are cached in `.cache/wiktionary/`.
  Wiktionary limits requests from one address, and on 2026-10-29 it asked for
  waits of 15 to 52 seconds after a few requests. The tool waits and goes on,
  so a dozen words can take a few minutes. Wiktionary's text is CC BY-SA: use
  it to check facts, and write every origin in your own words.
- `python3 -I tools/collocations.py abate insular` prints, from Datamuse, the
  words most often found right before and right after each form of the word,
  and the nouns an adjective most often describes (or the adjectives most
  often used with a noun). `--check "storm abated" "abate the *"` prints how
  often each phrase appears in Google Books from 2010 to 2022, per billion
  phrases of the same length; a `*` lists the most common words in that slot.
  The numbers matter: "storm abated" is about 17 per billion, while "tensions
  abate", which sounds natural, is 0.14.
  Google starts refusing requests (error 429) after about 15 to 30 phrases.
  On 2026-12-22, groups of about 15 with a 45-second pause between them
  worked.

### Fixed checks

`extras check` and `extras apply` reject:

- origin: empty, over 220 characters, more than two sentences, not starting
  with a capital letter or not ending with a period, an em dash, brackets,
  braces, markup, a URL or invisible characters. "Of unknown origin." is
  fine.
- roots: more than 3; anything but lowercase ASCII letters; under 3 letters;
  a bare prefix or suffix (pro, con, dis, per, sub, trans, -ous, -ate and
  others in `AFFIX_STOPLIST`); a root that does not appear as a whole word in
  the origin, compared without case or diacritics (so "prōlēs" in the origin
  names the root `proles`); the same root twice.
- register, on any sense: anything but null or one of `formal`, `informal`,
  `literary`, `disapproving`, `approving`, `humorous`, `old-fashioned`,
  `technical`.
- watchOut: an empty string (use null), over 160 characters, not starting with
  a capital letter or not ending with a period, an em dash, markup or a URL.
- pairings: 1 or more than 4 (none is fine); a pairing under 2 or over 4
  words; punctuation; no form of the headword; a capital letter on the first
  word or on the headword, or anywhere but a proper noun later in the phrase;
  the same pairing twice.
- other senses: a changed `definition`; a list of senses that no longer
  matches the record; an unknown register; more than 2 shown under Also
  means; a shown sense without a plain definition; a shown or changed plain
  definition that is not one capitalized sentence ending with a period, is
  over 20 words, names the word, or repeats the first sense.
- hook, when changed: the main worksheet's hook checks (20 to 240 characters,
  names the word), an em dash or markup.
- read-only fields that differ from the record.
- review and checker: every criterion scored 1 to 5, and the verdict rules of
  the main worksheet (`pass` or `fixed` needs every score from both at 4 or
  more; `flagged` needs notes).

### The extras rubric

Score every criterion from 1 to 5, on the same scale as the main rubric:

- 5: as good as a published learner's dictionary.
- 4: good. Small style nits at most.
- 3: usable, but a careful editor would change it.
- 2: misleading.
- 1: wrong.

The verdict rules are the same as on the main worksheet. For a word with
nothing to add in a field (no common mix-up, no pairing, no other meaning
worth showing), the right answer is the empty field, and it scores 5.

#### origin

One or two short sentences in plain words: the source language, the root
form and what it meant, and how that led to today's meaning when the link is
not obvious. `roots` is scored here too.

- It must be true. Run `tools/etymology.py` on every word and check every
  claim against it. Treat neat stories as suspect: popular etymology myths
  are a known trap in this repo (cabal's initials story, sagacious from sage;
  see "Traps found so far"). Wiktionary's sycophant entry itself tells the
  "showing the fig" story as a story; say no more than the sources support.
- Wiktionary can disagree with itself. Its juxtapose page gives Latin
  ponere, while its pose page gives pausare. Look up the base word too, and
  stop the origin where the pages agree.
- If Wiktionary marks an origin as uncertain or unknown, say so ("Of
  uncertain origin, perhaps from ...", "Of unknown origin.").
- Never copy Wiktionary, Etymonline or any dictionary's wording. Take the
  facts and write the sentence yourself. Short shared facts ("from Latin
  insula, island") are not copying; a source's whole sentence or its order of
  clauses is.
- Say how the old meaning became today's when that is not obvious.
  "Deserving applause" does not explain "believable" (plausible), and
  "farther" does not explain "hidden" (ulterior). Both failed on 2026-12-22.
- Name the word again where "it" could mean the root. "Latin latus is at the
  heart of it ... It was an adjective first" failed on 2026-12-22
  (collateral), because the second "it" read as latus.
- Repeating what the hook says is fine (the owner's decision).
- Keep the language names plain: "Latin", "Old French", "Ancient Greek". Use
  the source's spelling for the source word, with macrons if you like; the
  roots check ignores them.
- Good: "From Latin prolificus, from proles ("offspring") and facere ("to
  make"): a prolific writer turns out many works." (prolific)
- Low: "From the Latin." (too thin), or an origin that skips the step that
  explains today's meaning when it is not obvious (supercilious goes back to
  Latin supercilium, "eyebrow": the raised eyebrow of a haughty person).
- Low, 1: a made-up root or a folk story given as fact.

Roots:

- Only stems a learner could spot in other English words: `proles`
  (prolific, proliferate), `loqui` (eloquent, loquacious), `grex`
  (gregarious, egregious, congregate). Leave out stems that nothing else in
  English shows, and leave the list empty when there are none.
- Use the linking form: a Latin verb's infinitive (`loqui`, `ferre`,
  `facere`), a Latin noun or adjective's nominative (`proles`, `insula`), a
  Greek word transliterated the way English dictionaries spell it, with k, ch,
  y, ph, th, and e and o for eta and omega (`chronos`, `pathos`, `phobos`).
  Lowercase, no diacritics.
- Name the same form in `origin`, so the link is explained. Spell a root the
  way other words already have it: `extras status` lists the roots in the
  record, and `extras check` lists each root with the words that have it.
- A root counts toward the origin score: a wrong or bare-prefix root makes
  the origin 3 or lower.

#### hook

Score only whether every origin claim in the hook agrees with the checked
origin. The owner chose to keep the hooks, so do not otherwise rewrite them.

- 5: every claim about where the word comes from is true, or the hook makes
  no such claim (a sound-alike hook).
- 3: a claim that is loose but not false ("comes from" for a word that is
  only related).
- 1: a false root ("Sagacious comes from sage").
- Fix a false or loose claim with the smallest change that makes it true, and
  say what you changed and why in `review.notes`. The fixed hook goes through
  the main hook checks, and its clip is remade on apply.

#### tone

The `register` of the first sense, and of each other sense.

- Set a label only when it matters for using the word correctly: sycophant
  and supercilious are disapproving, and some words are formal or literary.
  Most words stay null.
- Check the labels Oxford Learner's, Cambridge and Longman give. The pages
  `tools/dictionary-defs.py` downloads are cached in `.cache/dict/`; search
  them for words such as formal, disapproving, literary. Use a label two of
  them agree on, except `formal`: use it only when all three mark the sense
  formal. Learner's dictionaries mark most of this list formal, and a label
  on half the words tells the learner nothing. On 2026-10-29 the first
  writers set `formal` on 13 of 24 words under the two-of-three rule.
  A cached Longman page can be a headword stub with only a cross-reference
  ("→ within/outside the purview of ...") and no label of its own. The
  label is on the phrase entry it points to, which the cache does not hold;
  open that page before deciding Longman leaves the sense unmarked (purview,
  2026-11-30).
  A Longman page can also hold a second entry from the Longman Business
  Dictionary, with its own labels. Only the main entry counts (accrue,
  2026-12-22, was marked formal from the business entry and failed).
- `technical` is for an other sense from a specialist field (insular's
  "relating to the insula of the brain"). Legal and money words whose first
  sense carries a "law" or "finance" label in those dictionaries stay null
  (affidavit, lien, indict).
- 5: the label matches the learner's dictionaries, or null rightly. 3: a
  label that is defensible but not needed, or a missing label that matters.
  2: a label that misleads (approving on a disapproving word). 1: wrong.

#### watchOut

A note for words people commonly misread or misuse, roughly 40 to 80 of the
579: enervate (it does not mean energize), noisome, nonplussed, fulsome, and
the like. Most words get null.

- One sentence: say what the word does not mean and what it does.
- It must be true. When usage is disputed (nonplussed meaning "unfazed",
  fulsome meaning "generous"), describe it as a dispute, not as a settled
  error or a settled meaning.
- Find evidence that people really mix the words up (a usage note, or the
  mistake turning up in print). An opposite or a word that looks similar is
  not enough. proponent/opponent and redact/retract came out again on
  2026-12-22 for lack of it.
- Write it yourself. Usage notes in Merriam-Webster, Oxford and Cambridge are
  dictionary text like any other.
- 5: a real, common mix-up, stated correctly and briefly; or null on a word
  with no common mix-up. 3: a note on a word nobody confuses, a wordy note,
  or no note on a classic misreading. 2: a dispute stated as settled. 1:
  wrong.

#### pairings

2 to 4 common collocations of the first sense, in lowercase: "fever abates",
"the storm abated", "supercilious smile", "prolific writer".

- Each must rest on real usage: the collocations tool's lists, or a phrase
  `--check` shows is common. Do not invent them. A phrase that sounds natural
  can be rare ("tensions abate").
- Each uses the word in its first sense, and is 2 to 4 words.
- Prefer partners that show the meaning (a noun, a verb) over ones that fit
  any word ("abated somewhat").
- Empty is fine when nothing is common.
- Check a common phrase against the first sense. "conservation easement"
  mostly limits the owner and gives nobody the use of the land, "amortize the
  cost" is the accounting sense, and "close liaison" is contact, not a person.
- Datamuse splits hyphenated phrases, so "year hiatus" is a piece of "six-year
  hiatus". Do not use a fragment.
- Do not repeat one phrase with different pronouns. recuse's "recuse
  himself", "recuse themselves" and "recused herself" failed twice on
  2026-12-12. A reflexive verb with no other common partner gets none.
- 5: common pairings that show the first sense. 4: common, but one is
  generic. 3: one is rare or belongs to another sense. 2: invented or
  unnatural. 1: ungrammatical or wrong.

#### alsoMeans

Which other senses to show under "Also means", and their plain definitions.

- Show an other sense only when it is a current meaning a learner will meet:
  insular's "relating to islands". At most 2.
- Do not show near-repeats of the first sense, rare senses, or senses that
  are another word's meaning (see "Other senses that are another word's
  meaning" in "Traps found so far"). A technical sense is shown only when a
  general reader often meets it (catalyst in chemistry, dissonance in music),
  with the `technical` label.
- Write the `plain` definition in everyday words, at most 20 words, without
  naming the word. Never copy a dictionary's definition.
- 5: the right senses (or none) with clear plain definitions. 3: shows a rare
  sense, misses a common one, or a plain definition a careful editor would
  change. 2: shows a sense that teaches a mix-up. 1: a wrong meaning.

### Extras runs

Use the "Big runs" layout: worksheets of 10 to 15 words, one writer subagent
and one reviewer subagent per worksheet, only the main session runs `apply`.

1. `npx tsx src/curate.ts extras next --count=100 --split=8` writes 8
   worksheets.
2. Fill the Wiktionary cache before starting the writers, so eight writers do
   not wait on the rate limit at once:

   ```
   python3 -I -c "import json,sys; print('\n'.join(w['headword'] for f in sys.argv[1:] for w in json.load(open(f))['words']))" out/curate/extras-<time>-*.json | xargs python3 -I tools/etymology.py > /dev/null
   ```

3. Start one writer per worksheet with the writer prompt below. As each
   finishes, start a new reviewer on that worksheet with the reviewer prompt.
   Reviewers open whatever path the prompt gives them, before they read the
   rules. On 2026-12-22 all five got the real worksheet's path at the start
   and so saw the writer's scores. Give them a copy without the `review`
   blocks, and name the real worksheet only in the last step, where they write
   their scores.
   For about 50 words the main session can write the extras itself. Collect
   the facts for all the words first (`etymology.py`, `collocations.py` and
   the tone labels in `.cache/dict/`) and write them in one script. It
   was done this way on 2026-12-22, and 13 of 50 failed the first review.
4. Fix what the reviewers find, clear the `checker` block of each changed
   word, and send those words back to the same reviewer.
5. Check all the worksheets together (`extras check a.json b.json ...`), so
   roots are spelled the same way across them, then apply them one at a time.

The writer prompt, with the paths filled in:

> You are the writer for one extras worksheet in Little Lexicon, a vocabulary
> app for adults studying for tests like the GRE. Your worksheet:
> `<worksheet>`. Read the "Extras" section of
> `.claude/skills/improve-words/SKILL.md` in full and follow it, and read
> "False roots and sound-alikes in hooks" and "Popular etymology myths" in
> "Traps found so far". From `pipeline/`, run `python3 -I tools/etymology.py`
> and `python3 -I tools/collocations.py` on all your words (each word as its
> own argument). For every word: write `origin` in your own words from the
> facts the tool shows, never from Wiktionary's or a dictionary's sentences,
> and say so when Wiktionary hedges; set `roots`, `register`, `watchOut` and
> `pairings`; and for each other sense set `plain`, `register` and
> `alsoMeans`. Change `hook` only if it makes a false origin claim, with the
> smallest change that makes it true. Score all 6 criteria, then fill in
> `review.scores`, `review.verdict` and `review.notes` (what you checked each
> origin against, and any hook change). The verdict is `fixed` whenever you
> filled in or changed any field, including an empty origin; `pass` only
> when you changed nothing. Leave the `checker` block alone. Do
> not change the read-only fields or any other sense's `definition`. Then run
> `npx tsx src/curate.ts extras check <worksheet>` from `pipeline/` and fix
> every problem except the missing checker scores. Do not run `apply`, and do
> not edit any other file (scratch files go in `<scratchpad>/<your batch>/`).
> When done, reply with a short table: each word, its verdict, its roots and
> tone, whether it has a watch-out note, and anything you flagged.

The reviewer prompt, with the paths filled in:

> You are the independent second reviewer for an extras worksheet in Little
> Lexicon, a vocabulary app for adults studying for tests like the GRE.
> Another session wrote it. Score it honestly and strictly. Read the "Extras"
> section of `.claude/skills/improve-words/SKILL.md`. Then, for each word in
> `<worksheet>`: do not read the `review` block (the writer's own scores);
> run `python3 -I tools/etymology.py` and `python3 -I tools/collocations.py`
> on the word from `pipeline/`; score the 6 criteria from 1 to 5 from the
> content fields alone. Check that every claim in the origin and the hook
> matches what Wiktionary supports (a neat story it does not support is
> wrong, and a hedge it makes must be kept), that the origin does not copy
> Wiktionary's or a dictionary's sentences, that each root is a stem a
> learner could spot in other English words and is in the linking form, that
> each tone label matches what learner's dictionaries mark, that each
> watch-out note is about a real, common mix-up and is true, that the
> pairings are common in the tool's data, and that each sense shown under
> Also means is a current meaning with a correct plain definition. Write only
> each word's `checker.scores` (keys: origin, hook, tone, watchOut, pairings,
> alsoMeans) and `checker.notes` (what is wrong for every score under 4,
> otherwise the weakest point). Do not edit anything else. Then run
> `npx tsx src/curate.ts extras check <worksheet>` from `pipeline/` and
> report a table of scores and every note under 4.
