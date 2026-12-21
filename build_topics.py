"""Build LexiCache topic word lists from English Wiktionary topical categories.

Input is a per-language English-edition Kaikki extract (JSONL or JSONL.gz).
Wiktionary sorts many words into topical categories such as Foods, Clothing or
Occupations. This script maps those categories to learner topics, keeps words
that the bundled translation packs can translate, and ranks them by frequency
with wordfreq. The word cards use these lists to build topic decks.
"""
import argparse
import gzip
import json
from pathlib import Path

from build_thesaurus import LANGUAGES, encode

# Learner topic -> Wiktionary category names. "{lang}" is the headword language name.
TOPICS = {
    # Horses, Cattle and Pigs are left out: they hold related words such as "stable" and "road".
    "Animals": ["Animals", "Mammals", "Birds", "Fish", "Insects", "Cats", "Dogs", "Rodents", "Reptiles",
                "Amphibians", "Primates", "Snakes", "Ducks"],
    "Food": ["Foods", "Meals", "Breads", "Desserts", "Cheeses", "Meats", "Soups", "Sweets", "Dairy products",
             "Seafood"],
    "Fruits": ["Fruits", "Berries", "Nuts"],
    "Vegetables": ["Vegetables"],
    "Drinks": ["Beverages"],
    "Herbs and spices": ["Herbs", "Spices", "Spices and herbs"],
    "Cooking": ["Cooking"],
    "Colors": ["Colors", "Colors of the rainbow"],
    "Body": ["Body parts", "Body", "Anatomy"],
    "Clothing": ["Clothing", "Footwear", "Headwear", "Jewelry", "Underwear"],
    "Family": ["Family", "Family members", "Female family members", "Male family members", "Parents", "Children"],
    "Jobs": ["Occupations"],
    "Weather": ["Weather"],
    "Days, months and seasons": ["Days of the week", "Months", "Seasons"],
    "Time": ["Time"],
    "Feelings": ["Emotions"],
    "Home": ["Furniture", "Rooms", "Kitchenware", "Containers", "Cutlery"],
    "Buildings": ["Buildings", "Buildings and structures"],
    "Transport": ["Vehicles", "Transport", "Automobiles"],
    "Tools": ["Tools"],
    "Sports and games": ["Sports", "Games", "Toys"],
    "Music": ["Musical instruments"],
    "Countries": ["Countries in Europe", "Countries in Asia", "Countries in Africa",
                  "Countries in South America", "Countries in North America", "Countries in the Caribbean"],
    "Plants and nature": ["Plants", "Trees", "Flowers", "Nature"],
    "School": ["Education"],
    "Numbers": ["{lang} cardinal numbers"],
    "Shapes": ["Shapes"],
    "Money": ["Currencies"],
    "Holidays": ["Holidays"],
}
MAX_WORDS = 80
EXCLUDED_TAGS = {"vulgar", "offensive", "derogatory", "slur", "obsolete", "archaic", "rare", "dated"}
SOURCE_URL = "https://kaikki.org/dictionary/{name}/"


def names(items):
    return {item if isinstance(item, str) else item.get("name") for item in items or []}


def categories(record, topical):
    """Topical categories of the word's main meaning.

    Prefer the first sense: "white" has an anatomy sense, but it is not a body word.
    Many entries keep their topic only at entry level ("dog" is in Dogs), so fall
    back to the entry's categories when the first sense names no topic.
    """
    senses = [s for s in record.get("senses", []) if not s.get("form_of")]
    if not senses:
        return set()
    everywhere = set()
    if len(senses) >= 3:
        # Wiktextract sometimes copies one sense's category onto every sense ("spring" is
        # in Cattle 39 times). A category on all senses of a long entry says nothing.
        everywhere = set.intersection(*(names(s.get("categories")) for s in senses))
    first = names(senses[0].get("categories")) & topical - everywhere
    return first or names(record.get("categories")) & topical - everywhere


def collect(lines, lang):
    """Return topic -> set of headwords found in that topic's categories."""
    name = LANGUAGES[lang]
    wanted = {topic: {c.format(lang=name) for c in cats} for topic, cats in TOPICS.items()}
    found = {topic: set() for topic in TOPICS}
    topical = set().union(*wanted.values())
    seen = set()
    for line in lines:
        record = json.loads(line)
        word = record.get("word", "")
        if record.get("lang_code") != lang or word in seen:
            continue
        # Only the first entry of a spelling: it is the main word. A later homograph
        # with a topical first sense ("will", "bow") would put a common word in the wrong deck.
        seen.add(word)
        if (not word or len(word.split()) > 2 or len(word) > 30 or word[0] == "-" or word[-1] == "-"
                or not word.replace(" ", "").replace("-", "").isalpha()):
            continue
        senses = [s for s in record.get("senses", []) if not s.get("form_of")]
        if not senses or set(senses[0].get("tags") or []) & EXCLUDED_TAGS:
            continue
        matched = categories(record, topical)
        for topic, cats in wanted.items():
            if matched & cats:
                found[topic].add(word)
    return found


def translatable(packs, lang):
    words = set()
    for other in LANGUAGES:
        path = packs / f"{lang}-{other}.json"
        if other != lang and path.exists():
            words.update(json.loads(path.read_text(encoding="utf8"))["entries"])
    return words


def build(found, lang, known, frequency):
    entries = {}
    for topic, words in found.items():
        usable = [w for w in words if w in known]
        # Single words first: compounds such as "health food" get inflated frequency estimates.
        usable.sort(key=lambda w: (" " in w, -frequency(w), w.casefold()))
        if len(usable) >= 8:
            entries[topic] = usable[:MAX_WORDS]
    if not entries:
        raise ValueError("No topics found")
    return dict(version=2, kind="topics", lang=lang, source="English Wiktionary via Kaikki",
                url=SOURCE_URL.format(name=LANGUAGES[lang]), license="CC BY-SA 4.0", entries=entries)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("input", type=Path, help="English-edition Kaikki extract for the language")
    parser.add_argument("--lang", choices=LANGUAGES, required=True)
    parser.add_argument("--packs", type=Path, default=Path("app/packs"))
    args = parser.parse_args()
    from wordfreq import zipf_frequency  # Build-time only. Install wordfreq==3.1.1.
    opener = gzip.open if args.input.suffix == ".gz" else open
    with opener(args.input, "rt", encoding="utf8") as lines:
        found = collect(lines, args.lang)
    pack = build(found, args.lang, translatable(args.packs, args.lang),
                 lambda w: zipf_frequency(w, args.lang))
    output = args.packs / f"topics-{args.lang}.json"
    output.write_bytes(encode(pack))
    print(f"{output}: {len(pack['entries'])} topics, {sum(map(len, pack['entries'].values()))} words")
