"""List worksheet text whose wording sits close to a dictionary's.

Compares every definition, plain definition, other sense and example in one or
more worksheets with the text of the seven dictionaries `dictionary-defs.py`
reads, and every wrong answer with the pages of its look-alike. Use it before
handing a worksheet to the second reviewer, and after every fix.

It prints a line when a dictionary text
- shares a run of 5 or more words with ours, or
- holds most of our content words (60% or more, at least 3 of them).

A hit is a place to look, not a verdict: short plain meanings overlap by
nature, and several dictionaries sharing the same words is fine. No hit is not
proof either, because Merriam-Webster, Collins and Britannica are not covered,
and a reworded copy that keeps a dictionary's structure can pass.

It reads main and extras worksheets. On an extras worksheet it does not check
`origin`, `hook` or `watchOut`: the downloaded texts are definitions and
examples, not etymologies or usage notes.

Usage, from `pipeline/`:

    python3 -I tools/copy-check.py out/curate/worksheet-<time>-a.json
    python3 -I tools/copy-check.py --words=lien,waive <worksheet...>

Pages are cached in `.cache/dict/`; missing ones are downloaded, 8 at a time.
"""

import importlib.util
import json
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('defs', os.path.join(HERE, 'dictionary-defs.py'))
defs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(defs)

STOP = set('''a an the of to in on at by for from with without and or nor but as than that which who whom whose
this these those it its is are was were be been being have has had do does did not no so such any some all each every
other another more most less least very too can could may might must should would will shall you your he she his her
him they them their we our us i me my one ones someone somebody something anyone anything everything if when while
where how what why because about into onto over under out up down off then there here also only just even often
usually especially person people thing things way'''.split())


def words(text):
    return re.findall(r"[a-z]+(?:'[a-z]+)?", text.lower())


def stem(word):
    word = word.split("'")[0]
    for ending in ('ing', 'edly', 'ed', 'es', 's', 'ly', 'e'):
        if word.endswith(ending) and len(word) - len(ending) >= 3:
            return word[:-len(ending)]
    return word


def content(text):
    return {stem(w) for w in words(text) if w not in STOP}


def longest_run(a, b):
    """The longest run of words the two texts share."""
    best, best_end = 0, 0
    previous = [0] * (len(b) + 1)
    for i, x in enumerate(a, 1):
        row = [0] * (len(b) + 1)
        for j, y in enumerate(b, 1):
            if x == y:
                row[j] = previous[j - 1] + 1
                if row[j] > best:
                    best, best_end = row[j], i
        previous = row
    return a[best_end - best:best_end]


def dictionary_texts(word, patterns):
    texts = []
    for source, source_patterns in patterns.items():
        page = defs.fetch(source, word)
        for pattern in source_patterns:
            for match in re.findall(pattern, page, flags=re.S):
                text = defs.clean(match.replace('\\"', '"'))
                if len(text) > 6 and '"label"' not in text and (source, text) not in texts:
                    texts.append((source, text))
    return texts


def compare(label, text, sources, min_run):
    ours, ours_content = words(text), content(text)
    hits = []
    for source, theirs in sources:
        run = longest_run(ours, words(theirs))
        run_ok = len(run) >= min_run and len([w for w in run if w not in STOP]) >= 2
        shared = ours_content & content(theirs)
        share = len(shared) / len(ours_content) if ours_content else 0
        if run_ok or (share >= 0.6 and len(shared) >= 3):
            hits.append((share, len(run), source, theirs, ' '.join(run)))
    if not hits:
        return 0
    hits.sort(reverse=True)
    print(f'{label}: {text}')
    for share, run, source, theirs, run_text in hits[:3]:
        print(f'    {source} ({share:.0%} of our words, run of {run}: "{run_text}"): {theirs[:300]}')
    return 1


def main():
    args = sys.argv[1:]
    only = set()
    for arg in args:
        if arg.startswith('--words='):
            only = set(arg[len('--words='):].split(','))
    entries = []
    for path in [a for a in args if not a.startswith('--')]:
        with open(path, encoding='utf-8') as f:
            entries += [w for w in json.load(f)['words'] if not only or w['headword'] in only]

    needed = {w['headword'] for w in entries}
    needed |= {a['lookalike'].lower() for w in entries for a in w.get('wrongAnswers', []) if a.get('lookalike')}
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda pair: defs.fetch(*pair), [(s, w) for w in sorted(needed) for s in defs.SOURCES]))

    checked = hits = 0
    for entry in entries:
        head = entry['headword']
        own = dictionary_texts(head, defs.PATTERNS)
        for field in ('definition', 'plain'):
            if entry.get(field):
                checked += 1
                hits += compare(f'{head} {field}', entry[field], own, 5)
        for sense in entry.get('otherSenses', []):
            checked += 1
            hits += compare(f'{head} other sense', sense if isinstance(sense, str) else sense['definition'], own, 5)
            # Extras worksheets also hold a plain definition for each other sense.
            if isinstance(sense, dict) and sense.get('plain'):
                checked += 1
                hits += compare(f'{head} other sense, plain', sense['plain'], own, 5)
        for answer in entry.get('wrongAnswers', []):
            other = answer.get('lookalike', '').lower()
            checked += 1
            hits += compare(f'{head} wrong answer ({other})', answer['meaning'], dictionary_texts(other, defs.PATTERNS), 5)
        scenes = dictionary_texts(head, defs.EXAMPLE_PATTERNS)
        for example in entry.get('examples', []):
            checked += 1
            text = example if isinstance(example, str) else example['text']
            hits += compare(f'{head} example', text, scenes, 6)
    print(f'{checked} texts checked, {hits} to look at.')


if __name__ == '__main__':
    main()
