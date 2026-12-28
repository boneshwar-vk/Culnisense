"""How a line is said aloud. The page shows "2 tbsp oil"; the voice says "2 tablespoons of oil", as a person would.
Fixed rules, so it costs nothing, takes no time and also covers what the model writes. Only the voice gets this text."""
import re

# short form: (one, many). "tbsp" and "tsp" are read anywhere, the others only after a number.
SPOONS = {"tbsp": ("tablespoon", "tablespoons"), "tsp": ("teaspoon", "teaspoons")}
UNITS = {**SPOONS, "g": ("gram", "grams"), "kg": ("kilo", "kilos"), "mg": ("milligram", "milligrams"), "ml": ("millilitre", "millilitres"),
         "l": ("litre", "litres"), "cm": ("centimetre", "centimetres"), "mm": ("millimetre", "millimetres"), "oz": ("ounce", "ounces"),
         "lb": ("pound", "pounds"), "min": ("minute", "minutes"), "hr": ("hour", "hours"), "sec": ("second", "seconds"), "pc": ("piece", "pieces")}
ALSO = {"tbs": "tbsp", "tbsps": "tbsp", "tbsp": "tbsp", "tsps": "tsp", "gm": "g", "gms": "g", "gr": "g", "grm": "g", "kgs": "kg", "mls": "ml", "ltr": "l", "ltrs": "l",
        "lt": "l", "lbs": "lb", "mins": "min", "hrs": "hr", "secs": "sec", "pcs": "pc", "cms": "cm"}
# In the other languages the translation mostly has the full word already. What stayed in Latin letters is said like this.
WORDS = {
    "hi-IN": "tbsp=टेबलस्पून tsp=टीस्पून g=ग्राम kg=किलो ml=मिलीलीटर l=लीटर cm=सेंटीमीटर min=मिनट hr=घंटे to=से half=आधा quarter=चौथाई deg=डिग्री and=और percent=प्रतिशत",
    "mr-IN": "tbsp=टेबलस्पून tsp=टीस्पून g=ग्रॅम kg=किलो ml=मिलीलीटर l=लिटर cm=सेंटीमीटर min=मिनिटे hr=तास to=ते half=अर्धा quarter=पाव deg=अंश and=आणि percent=टक्के",
    "ta-IN": "tbsp=டேபிள்ஸ்பூன் tsp=டீஸ்பூன் g=கிராம் kg=கிலோ ml=மில்லிலிட்டர் l=லிட்டர் cm=சென்டிமீட்டர் min=நிமிடங்கள் hr=மணிநேரம் to=முதல் half=அரை quarter=கால் deg=டிகிரி and=மற்றும் percent=சதவீதம்",
    "te-IN": "tbsp=టేబుల్‌స్పూన్ tsp=టీస్పూన్ g=గ్రాములు kg=కిలో ml=మిల్లీలీటర్లు l=లీటర్ cm=సెంటీమీటర్లు min=నిమిషాలు hr=గంటలు to=నుండి half=అర quarter=పావు deg=డిగ్రీలు and=మరియు percent=శాతం",
    "kn-IN": "tbsp=ಟೇಬಲ್‌ಸ್ಪೂನ್ tsp=ಟೀಸ್ಪೂನ್ g=ಗ್ರಾಂ kg=ಕಿಲೋ ml=ಮಿಲಿಲೀಟರ್ l=ಲೀಟರ್ cm=ಸೆಂಟಿಮೀಟರ್ min=ನಿಮಿಷ hr=ಗಂಟೆ to=ರಿಂದ half=ಅರ್ಧ quarter=ಕಾಲು deg=ಡಿಗ್ರಿ and=ಮತ್ತು percent=ಶೇಕಡಾ",
    "ml-IN": "tbsp=ടേബിൾസ്പൂൺ tsp=ടീസ്പൂൺ g=ഗ്രാം kg=കിലോ ml=മില്ലിലിറ്റർ l=ലിറ്റർ cm=സെന്റിമീറ്റർ min=മിനിറ്റ് hr=മണിക്കൂർ to=മുതൽ half=അര quarter=കാൽ deg=ഡിഗ്രി and=ഒപ്പം percent=ശതമാനം",
    "bn-IN": "tbsp=টেবিল চামচ tsp=চা চামচ g=গ্রাম kg=কিলো ml=মিলিলিটার l=লিটার cm=সেন্টিমিটার min=মিনিট hr=ঘণ্টা to=থেকে half=আধা quarter=সিকি deg=ডিগ্রি and=এবং percent=শতাংশ",
    "gu-IN": "tbsp=ટેબલસ્પૂન tsp=ટીસ્પૂન g=ગ્રામ kg=કિલો ml=મિલીલીટર l=લીટર cm=સેન્ટીમીટર min=મિનિટ hr=કલાક to=થી half=અડધો quarter=પા deg=ડિગ્રી and=અને percent=ટકા",
    "pa-IN": "tbsp=ਟੇਬਲਸਪੂਨ tsp=ਟੀਸਪੂਨ g=ਗ੍ਰਾਮ kg=ਕਿਲੋ ml=ਮਿਲੀਲੀਟਰ l=ਲੀਟਰ cm=ਸੈਂਟੀਮੀਟਰ min=ਮਿੰਟ hr=ਘੰਟੇ to=ਤੋਂ half=ਅੱਧਾ quarter=ਚੌਥਾਈ deg=ਡਿਗਰੀ and=ਅਤੇ percent=ਫ਼ੀਸਦੀ",
    "od-IN": "tbsp=ଟେବୁଲ ଚାମଚ tsp=ଚା ଚାମଚ g=ଗ୍ରାମ kg=କିଲୋ ml=ମିଲିଲିଟର l=ଲିଟର cm=ସେଣ୍ଟିମିଟର min=ମିନିଟ hr=ଘଣ୍ଟା to=ରୁ half=ଅଧା quarter=ଚୌଠେ deg=ଡିଗ୍ରୀ and=ଏବଂ percent=ପ୍ରତିଶତ",
}
WORDS = {lang: dict(re.findall(r"(\w+)=(.+?)(?= \w+=|$)", line, re.A)) for lang, line in WORDS.items()}

SHORT = "|".join(sorted({*UNITS, *ALSO}, key=len, reverse=True))
FRACTION = {"½": "1/2", "¼": "1/4", "¾": "3/4", "⅓": "1/3", "⅔": "2/3"}
SAY = {"1/2": "half", "1/4": "quarter", "3/4": "three quarters", "1/3": "a third", "2/3": "two thirds"}
AMOUNT = r"(?P<n>\d+(?:[.,]\d+)?(?: and a (?:half|quarter)| and three quarters)?|(?:(?:a|one) )?half(?: a)?|three quarters(?: of a)?|(?:(?:a|one) )?quarter|a third|two thirds|an?|one|two|three|four|five|six|few)"
NOT_OF = r"(?!\s+(?:of|and|or|each|per|for|in|into|to|more|at|from|with|on|until|till|then|left|is|are|was|if|when|thick|long|wide|apart|away|ago|later|before|after|cubes?|pieces|slices|strips)\b|\s+(?:cooked|dry|raw)\b(?!\s+\w))"


def _english(text: str) -> str:
    def unit(m):
        n, key = m["n"].lower(), m["u"].lower().rstrip(".")
        key = key if key in UNITS else ALSO.get(key, key)
        one, many = UNITS.get(key, ("cup", "cups"))
        single = n in ("1", "a", "an", "one") or n.startswith("0.") or not re.search(r"\d| ?few|two|three|four|five|six", n)
        if "half" in n and not n[0].isdigit():
            amount = f"half a {one}"
        elif n.startswith("three quarters") or n in ("two thirds", "a third"):
            amount = f"{n.removesuffix(' of a')} of a {one}"
        elif "quarter" in n and not n[0].isdigit():
            amount = f"a quarter {one}"
        else:
            shape = re.match(r"\s+(?:cubes?|pieces?|slices?|strips?|thick|long)\b", text[m.end():])      # "in 2 centimetre cubes"
            tin = key in ("g", "kg", "ml", "l") and re.match(r"\s+(?:tins?|cans?|packs?|packets?|bottles?|jars?)\b", text[m.end():])      # "a 400 gram tin"
            amount = f"{m['n']} {one if single or tin or (shape and key in ('cm', 'mm')) else many}"
        amount = amount[0].upper() + amount[1:] if m["n"][0].isupper() else amount
        rest, stop = text[m.end():], m["u"].endswith(".")
        if stop and re.match(r"\s*$|\s+[A-Z]", rest):                                # the end of a sentence, not of a short form
            return amount + "."
        return amount + (" of" if m["of"] is not None and re.match(r"\s+[A-Za-z]", rest) and key not in ("min", "hr", "sec") and not re.match(r"\s+(?:tins?|cans?|packs?|packets?|bottles?|jars?)\b", rest) else "")

    text = re.sub(rf"\b{AMOUNT}\s*(?P<u>(?:{SHORT})\b\.?(?!\w)|cups?\b)(?P<of>{NOT_OF}(?=\s+[a-z]))?", unit, text, flags=re.I)
    text = re.sub(r"\b(many|more|few) (tbsp|tsp)s?\b", lambda m: f"{m[1]} {UNITS[m[2].lower()][1]}", text, flags=re.I)
    return re.sub(r"\b(tbsp|tsp)s?\b\.?", lambda m: UNITS[m[1].lower()][0], text, flags=re.I)      # one that stands alone


def spoken(text: str, lang: str = "en-IN") -> str:
    """The same words with every short form written out."""
    w = WORDS.get(lang)
    say = lambda en, key: w[key] if w else en
    text = re.sub("[½¼¾⅓⅔]", lambda m: " " + FRACTION[m[0]], text or "")
    text = re.sub(r"(\d) ?[–—-] ?(\d)", lambda m: f"{m[1]} {say('to', 'to')} {m[2]}", text)      # 2-3 minutes
    text = re.sub(r"\b(\d{2,3}) ?C\b(?! ?\w)", lambda m: f"{m[1]}°C", text)                   # "heat to 180 C"
    if w:
        text = re.sub(r"(\d) +(1/2|1/4|3/4)(?![\d/])", lambda m: m[1] + {"1/2": ".5", "1/4": ".25", "3/4": ".75"}[m[2]], text)      # 1 1/2 is said 1.5
        text = re.sub(r"(?<![\d/] )(?<![\d/])1/([24])(?![\d/])", lambda m: w["half" if m[1] == "2" else "quarter"], text)
    else:
        text = re.sub(r"(\d) +(1/2|1/4|3/4)(?![\d/])", lambda m: f"{m[1]} and {'a ' if m[2][0] == '1' else ''}{SAY[m[2]]}", text)
        text = re.sub(r"(?<![\d/])(1/2|1/4|3/4|1/3|2/3)(?![\d/])", lambda m: SAY[m[1]], text)
    text = re.sub(r"\s?°\s?([CF])\b", lambda m: f" {say('degrees', 'deg')}" + ({"C": " Celsius", "F": " Fahrenheit"}[m[1]] if not w else ""), text)
    text = re.sub(r"\s?°", f" {say('degrees', 'deg')}", text)
    text = re.sub(r"(?<=\d)\s?%", f" {say('percent', 'percent')}", text)
    text = re.sub(r"\s*&\s*", f" {say('and', 'and')} ", text)
    if w:
        def unit(m):
            key = m[2].lower().rstrip("."); key = key if key in UNITS else ALSO.get(key, key)
            return f"{m[1]} {w[key]}" if key in w else m[0]
        text = re.sub(rf"(\d)\s?((?:{SHORT})\b\.?)(?![a-z])", unit, text, flags=re.I)
        text = re.sub(r"(?<![a-z])(tbsp|tsp)s?\b\.?", lambda m: w[m[1].lower()], text, flags=re.I)
    else:
        text = re.sub(r"\bapprox\b\.?", "about", _english(text), flags=re.I)
        text = re.sub(r"\be\.g\.,?", "for example", text, flags=re.I)
        text = re.sub(r"\betc\b\.?", "and so on", text, flags=re.I)
    return re.sub(r"[ \t]{2,}", " ", text).strip()
