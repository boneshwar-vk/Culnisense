"""Opening a page by voice: "open the inventory", "open the milk products", "show me South Indian food", "go back".

What is said this plainly needs no model: every word has to be an order, a filler or the name of a place, so a question such as
"how much milk is left" never opens anything. The names on the labels count in the cook's own language too. Whatever is said
in another way is understood by the voice model, which gets the same list of places (app/prompts/voice_open.txt)."""
import re

SHELVES = {
    "masala": "masalas|masala|spices|spice|spice box|masala box|masala dabba",
    "dals": "dals and pulses|dal and pulses|dals|dal|pulses|lentils|beans and lentils",
    "grains": "rice and atta|rice and flour|grains|flours|flour|atta",
    "dairy": "milk products|milk product|milk items|milk item|dairy products|dairy product|dairy|milk",
    "vegetables": "vegetables|vegetable|veggies|veg|sabzi|sabji",
    "fruits": "fruits|fruit",
    "oils": "oils and ghee|oil and ghee|oils|oil|ghee",
    "dryfruits": "dry fruits|dry fruit|dried fruits|nuts|dry fruits and nuts",
    "more": "tea sugar and more|tea and sugar|tea sugar|tea coffee and sugar",
}
KITCHENS = {
    "south": "south indian|south india|south", "north": "north indian|north india|north", "west": "west indian|west india|west",
    "east": "east indian|east india|east", "jain": "jain", "street": "street|street side", "vrat": "vrat|fasting|fast|upvas",
    "sweets": "sweets|sweet|desserts|dessert|mithai",
}
LISTS = {
    "breakfast": "breakfast|breakfasts", "curries": "curries and dal|curries|curry", "rice": "rice",
    "teatime": "tea and sweets|tea time|teatime", "under15": "under 15 minutes|under fifteen minutes|quick",
    "alldishes": "all dishes|all recipes|recipes|dishes|recipe list",
}
PAGES = {
    "home": "home|home page|main page|start page|cuisines|cuisine|kitchens", "search": "search|search page|reels|trending|trending now",
    "saved": "saved|saved dishes|saved recipes|my saved dishes|favourites|favorites", "profile": "profile|my profile",
    "new": "new chat", "inventory": "inventory|inventory page|kitchen inventory|pantry|cupboard|kitchen shelf|whole shelf|all shelves",
}
WATCH = "expired|expired items|expired products|expiring|expiring soon|about to expire|going to expire|need to use first|use first|use soon|dates to watch|gone bad"
# place key: its names. "inventory:" and "group:" are followed by the page inside.
PLACES = {**PAGES, **{f"inventory:{k}": v for k, v in SHELVES.items()}, "inventory:first": WATCH, "inventory:scan": "scan|scan a product|scan product|scanner",
          **{f"group:{k}": v for k, v in {**KITCHENS, **LISTS}.items()}}

# An order to open something. The other languages are written the way speech to text writes them.
OPEN = """open|open up|show|show me|go to|take me to|take me|bring up|let me see|i want to see|see|what is in|what's in|whats in|what do i have in|choose|select
kholo|khol do|dikhao|dikha do|खोलो|खोल दो|खोलिए|खोलें|दिखाओ|दिखा दो|दिखाइए|दिखाएं|उघडा|उघड|दाखवा|दाखव
திற|திறக்கவும்|திறங்க|திறந்து|காட்டு|காட்டவும்|காட்டுங்க|காமி|ஓபன்|ತೆರೆ|ತೆರೆಯಿರಿ|ತೆಗೆ|ತೋರಿಸು|ತೋರಿಸಿ|ಓಪನ್|తెరువు|తెరవండి|తెరవు|చూపించు|చూపించండి|ఓపెన్
തുറക്കൂ|തുറക്കുക|തുറക്ക്|കാണിക്കൂ|കാണിക്കുക|കാണിക്ക്|ഓപ്പൺ|খোলো|খুলুন|খোল|দেখাও|দেখান|ખોલો|ખોલ|બતાવો|બતાવ|ਖੋਲ੍ਹੋ|ਖੋਲੋ|ਦਿਖਾਓ|ਵਿਖਾਓ|ଖୋଲ|ଖୋଲନ୍ତୁ|ଦେଖାଅ|ଦେଖାନ୍ତୁ|ओपन""".replace("\n", "|")
ASK = "what is|what's|whats|what should i|what shall i|what has|what|which"          # opens only the page of dates: "what is dal?" is a question for the voice
CLOSE = "close|shut|बंद करो|बंद कर दो|बंद करा|மூடு|மூடவும்|ಮುಚ್ಚಿ|ಮುಚ್ಚು|మూసెయ్|మూసివేయండి|അടയ്ക്കൂ|বন্ধ করো|બંધ કરો|ਬੰਦ ਕਰੋ|ବନ୍ଦ କର"
BACK = "go back|back|previous page|वापस|वापस जाओ|पीछे जाओ|मागे जा|பின்னால் போ|பின்னாடி போ|ಹಿಂದೆ ಹೋಗು|ಹಿಂದೆ|వెనక్కి వెళ్ళు|వెనక్కి|പിന്നോട്ട് പോകൂ|ফিরে যাও|પાછા જાઓ|ਵਾਪਸ ਜਾਓ|ପଛକୁ ଯାଅ"
SCROLL = {"down": "scroll down|show more|show me more|further down|और दिखाओ|नीचे|नीचे जाओ|கீழே|கீழே போ|ಕೆಳಗೆ|కిందికి|താഴേക്ക്|নিচে|નીચે|ਹੇਠਾਂ|ତଳକୁ|खाली", "up": "scroll up|go up|ऊपर|ऊपर जाओ|மேலே|ಮೇಲೆ|పైకి|മുകളിലേക്ക്|উপরে|ઉપર|ਉੱਪਰ|ଉପରକୁ|वर"}
FILL = """a an the my our me to of in on for from all and then now next also is are it its that this which please okay ok hey hi so um uh yes yeah just can could you will would i want culnisense
page box boxes shelf shelves section category categories compartment rack part items things stuff products product side food foods dish dishes cuisine cuisines kitchen kitchens recipe recipes list there again karo kar do dena de zara
कृपया ज़रा जरा करो कर दो को का की के में से और अब फिर मेरी मेरा मुझे करा ला चे ची चा आणि பண்ணு பண்ணுங்க செய் என் ஐ மற்றும் இப்போ ಮಾಡು ಮಾಡಿ ನನ್ನ ಮತ್ತು ಈಗ చేయి చెయ్యి చేయండి నా మరియు ఇప్పుడు ചെയ്യൂ ചെയ്യുക എന്റെ പിന്നെ করো করুন আমার এবং এখন કરો કર મારી મારું અને હવે ਕਰੋ ਮੇਰੀ ਅਤੇ ਹੁਣ କର ମୋର ଏବଂ""".split()

# The page's own name in other scripts, as speech to text writes the English word
INVENTORY = "इन्वेंटरी|इन्वेंट्री|इनवेंटरी|इन्वेन्टरी|இன்வென்டரி|இன்வென்ட்ரி|இன்வெண்டரி|ಇನ್ವೆಂಟರಿ|ಇನ್ವೆಂಟ್ರಿ|ఇన్వెంటరీ|ఇన్వెంటరి|ഇൻവെന്ററി|ഇൻവെന്ററി|ইনভেন্টরি|ઇન્વેન્ટરી|ਇਨਵੈਂਟਰੀ|ਇਨਵੈਂਟ੍ਰੀ|ଇନଭେଣ୍ଟୋରୀ"


def plain(text: str) -> list[str]:
    return re.sub(r"[^\w\s'\u0900-\u0D7F\u200c\u200d]|_", " ", text.lower().replace("’", "'")).split()


def _table(rows: dict[str, str]) -> dict[tuple[str, ...], str]:
    return {tuple(plain(name)): key for key, names in rows.items() for name in names.split("|") if plain(name)}


NAMES = _table({**PLACES, "inventory": f"{PLACES['inventory']}|{INVENTORY}"})
ORDERS = _table({"open": OPEN, "ask": ASK, "close": CLOSE, "back": BACK, **SCROLL})
INDIC = re.compile(r"[\u0900-\u0D7F]")


def find(text: str, page: str = "", labels: dict[str, str] | None = None) -> str:
    """The place that is meant, or "". page is where the cook is now ("inventory:dairy"), labels the names of places in their language."""
    words, names = plain(text), {**NAMES, **_table(labels or {})}
    if not 0 < len(words) <= 14:
        return ""
    inside, longest = page.startswith("inventory"), max(map(len, names))
    if inside:                                       # in front of the shelf "rice" is the rice in the kitchen, and elsewhere the rice dishes
        names |= {("rice",): "inventory:grains", ("tea",): "inventory:more", ("sugar",): "inventory:more", ("coffee",): "inventory:more", ("beans",): "inventory:dals"}
    places, orders, n = [], [], 0

    def match(table, size):
        part = tuple(words[n:n + size])
        if len(part) < size:
            return None
        if part in table:
            return table[part]
        # Indian languages put endings on a word, such as the "ஐ" of "இன்வென்டரியை"
        return next((v for k, v in table.items() if len(k) == size and k[:-1] == part[:-1] and len(k[-1]) > 3 and INDIC.match(k[-1])
                     and part[-1].startswith(k[-1][:-1]) and len(part[-1]) - len(k[-1]) < 5), None)

    while n < len(words):
        for size in range(min(longest, len(words) - n), 0, -1):
            order, place = match(ORDERS, size), match(names, size)
            if order or place:
                (orders if order else places).append(order or place)
                n += size
                break
        else:
            if words[n] not in FILL:
                return ""                            # something else was said: the voice model decides
            n += 1
    for order in ("down", "up", "back"):
        if order in orders and not places:
            return order
    if "close" in orders:
        return "home" if places == ["inventory"] else "back" if inside else ""
    if not places:
        return ""
    place = next((p for p in reversed(places) if ":" in p), places[-1])      # "open the inventory, open the milk products"
    if "ask" in orders and (place != "inventory:first" or not (inside or any(w.startswith("expir") for w in words))):
        return ""                                    # "what should I use first?" in front of a recipe is about the recipe
    if "open" in orders:
        return place
    return place if place in ("inventory", "inventory:first", "inventory:scan") or (inside and place.startswith("inventory")) or (page and len(words) > 1 and place.startswith("group")) else ""


def known(place: str) -> str:
    """The key of a place that the voice model named, or ""."""
    place = re.sub(r"\s", "", place.lower())
    return place if place in PLACES or place in ("back", "down", "up") else ""


# The key of the name on the screen, for the places that have one
LABELS = {**{f"inventory:{k}": f"cat{k}" for k in SHELVES}, **{f"group:{k}": f"kit{k}" for k in KITCHENS}, **{p: p for p in ("inventory", "search", "saved", "profile", "home")},
          "inventory:first": "invfirst", "group:breakfast": "breakfast", "group:curries": "curries", "group:rice": "rice", "group:alldishes": "alldishes"}


def labels(texts: dict[str, str]) -> dict[str, str]:
    """The names of the places, for find(). texts: the screen texts, by key, in the cook's language."""
    return {place: texts[k] for place, k in LABELS.items() if texts.get(k)}
