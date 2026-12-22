"""Compare a worksheet's texts with the dictionary pages in `.cache/dict/`.

For every definition, plain definition, other sense and wrong answer, it finds
the closest definition of the same word (for a wrong answer, of its
look-alike) in the seven dictionaries `dictionary-defs.py` reads. For every
example, it finds the closest example sentence. It prints the pairs that share
a lot of wording.

It is a first filter, not a verdict. It compares words, so it misses a copied
frame written with synonyms ("a large amount of" for "a great deal of"), and
it flags short plain phrasing that every dictionary shares. Read the pages too.

It reads main and extras worksheets. On an extras worksheet it skips `origin`,
`hook` and `watchOut`, because the downloaded texts are definitions and
examples, not etymologies or usage notes.

Usage, from `pipeline/`:

    python3 -I tools/copy-check.py out/curate/worksheet-X.json [more.json ...]
    python3 -I tools/copy-check.py --words=glib,wry out/curate/worksheet-X.json
    python3 -I tools/copy-check.py --all out/curate/worksheet-X.json

`--all` prints the closest match for every text, flagged or not. Missing pages
are downloaded first, three at a time per site.
"""

import importlib.util
import json
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('dictionary_defs', os.path.join(HERE, 'dictionary-defs.py'))
defs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(defs)

STOP = set('''a an and any are as at be been being by do does doing done for from had has have having if in into is it
its not of off on one ones or out over own so some somebody someone something someones somethings such than that the
their them then there they this those to too up very was were when where which who whom whose will with without you
your his her he she him i we us our my me can could would should may might must often especially usually about people
person thing things way etc more most much no what how because but all'''.split())
FLAG_SHARE = 0.6  # share of the text's content words found in the dictionary's text
FLAG_RUN = 5  # words in a row that are the same


def tokens(text):
    return re.findall(r"[a-z]+", text.lower().replace("'s", '').replace("’s", ''))


def stem(word):
    for suffix in ('ingly', 'edly', 'ness', 'ing', 'ies', 'ied', 'ed', 'es', 'ly', 's', 'e', 'y'):
        if word.endswith(suffix) and len(word) - len(suffix) >= 3:
            word = word[: -len(suffix)]
            break
    return word[:-1] if len(word) > 4 and word[-1] == word[-2] else word


def content(text):
    return {stem(t) for t in tokens(text) if t not in STOP}


def longest_run(a, b):
    best, end, prev = 0, 0, [0] * (len(b) + 1)
    for i, x in enumerate(a):
        row = [0] * (len(b) + 1)
        for j, y in enumerate(b):
            if x == y:
                row[j + 1] = prev[j] + 1
                if row[j + 1] > best:
                    best, end = row[j + 1], i + 1
        prev = row
    return best, ' '.join(a[end - best:end])


_cache = {}


def entries(word, examples):
    """Every definition (or example) of the word, as (source, text) pairs."""
    key = (word, examples)
    if key not in _cache:
        patterns = defs.EXAMPLE_PATTERNS if examples else defs.PATTERNS
        found = []
        for source, regexes in patterns.items():
            page = defs.fetch(source, word)
            for regex in regexes:
                for match in re.findall(regex, page, flags=re.S):
                    text = defs.clean(match.replace('\\"', '"'))
                    if len(text) > 6 and '"label"' not in text and (source, text) not in found:
                        found.append((source, text))
        _cache[key] = found
    return _cache[key]


def closest(text, word, examples):
    mine, mine_tokens, best = content(text) - content(word), tokens(text), None
    for source, theirs in entries(word, examples):
        # A long usage note shares words by chance, so compare it by sentence.
        for part in re.split(r'(?<=[.;:!?])\s+', theirs):
            shared = mine & content(part)
            share = len(shared) / len(mine) if mine else 0
            run, phrase = longest_run(mine_tokens, tokens(part))
            score = max(share, run / 8)
            if best is None or score > best[0]:
                best = (score, share, run, phrase, len(shared), source, part)
    return best


def texts(entry):
    head = entry['headword']
    yield 'definition', head, entry['definition'], False
    yield 'plain', head, entry['plain'], False
    for i, sense in enumerate(entry['otherSenses']):
        # An extras worksheet holds a plain definition with each other sense.
        extras = isinstance(sense, dict)
        yield f'otherSense {i + 1}', head, sense['definition'] if extras else sense, False
        if extras and sense.get('plain'):
            yield f'otherSense {i + 1} plain', head, sense['plain'], False
    for wrong in entry.get('wrongAnswers', []):
        yield f"wrong answer ({wrong['lookalike']})", wrong['lookalike'].lower(), wrong['meaning'], False
    for i, example in enumerate(entry['examples']):
        yield f'example {i + 1}', head, example if isinstance(example, str) else example['text'], True


def main():
    args = sys.argv[1:]
    show_all = '--all' in args
    only = next((set(a.split('=', 1)[1].split(',')) for a in args if a.startswith('--words=')), None)
    entries_to_check = []
    for path in [a for a in args if not a.startswith('--')]:
        with open(path, encoding='utf-8') as f:
            entries_to_check += [e for e in json.load(f)['words'] if not only or e['headword'] in only]

    words = {t[1] for e in entries_to_check for t in texts(e)}
    pools = {source: ThreadPoolExecutor(3) for source in defs.SOURCES}
    for word in words:
        for source, pool in pools.items():
            pool.submit(defs.fetch, source, word)
    for pool in pools.values():
        pool.shutdown()

    flagged = total = 0
    for entry in entries_to_check:
        lines = []
        for label, word, text, examples in texts(entry):
            total += 1
            match = closest(text, word, examples)
            if match is None:
                lines.append(f'  ? {label}: no dictionary text found for "{word}", check it by hand')
                continue
            _, share, run, phrase, shared, source, theirs = match
            # A run made of the word and small words ("under the aegis of the") is an idiom.
            long_run = run >= FLAG_RUN and len(content(phrase) - content(word)) >= 2
            flag = (share >= FLAG_SHARE and shared >= 2) or long_run
            flagged += flag
            if flag or show_all:
                lines.append(f'  {"!" if flag else " "} {label}: {text}\n'
                             f'      {source}: {theirs[:300]}\n'
                             f'      shares {round(share * 100)}% of the content words; longest run {run} ("{phrase}")')
        if lines:
            print(f"=== {entry['headword']}")
            print('\n'.join(lines))
    print(f'\n{flagged} of {total} texts share a lot of wording with a dictionary.')


if __name__ == '__main__':
    main()
