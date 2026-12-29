"""The last thing before the voice: written language becomes the way people talk at home. The page keeps the written form.
Only fixed rules, so it costs no time and no credit, and saying it twice changes nothing. Tamil needs it most: it is written
one way and spoken another. What stands in quotes is a command for the cook to say, and stays as it is."""
import re

TA = "\u0B80-\u0BFF"
END = f"(?![{TA}])"          # the end of a Tamil word
WORD = f"(?<![{TA}])"        # its beginning

TAMIL = [(re.compile(a), b) for a, b in [
    # whole phrases and words
    (r"தயவுசெய்து ", ""), (r"நிமிடம் கடந்துவிட்டது", "நிமிஷம் ஆயிடுச்சு"), (r"போய்விட்டது" + END, "போயிடுச்சு"), (r"முடிந்துவிட்டது" + END, "முடிஞ்சிடுச்சு"), (r"ஆகிவிட்டது" + END, "ஆயிடுச்சு"),
    (WORD + "நிமிடங்கள்" + END, "நிமிஷம்"), (WORD + "நிமிட", "நிமிஷ"), (WORD + "நன்றாக[க்ச்ப்த்]*" + END, "நல்லா"), (WORD + "சற்று" + END, "கொஞ்சம்"), (WORD + "சிறிது" + END, "கொஞ்ச"),
    (WORD + "தண்ணீரிலிருந்து" + END, "தண்ணில இருந்து"), (r"தண்ணீர்" + END, "தண்ணி"), (WORD + "தண்ணீரை(?=க்|ச்|ப்|த்|" + END + ")", "தண்ணியை"), (WORD + "தண்ணீரும்" + END, "தண்ணியும்"), (WORD + "தண்ணீரில்" + END, "தண்ணில"),
    (WORD + "இல்லை" + END, "இல்ல"), (WORD + "மீண்டும்" + END, "மறுபடியும்"), (WORD + "பிறகு" + END, "அப்புறம்"), (WORD + "இப்போதே" + END, "இப்பவே"), (WORD + "இப்போது" + END, "இப்போ"), (WORD + "அப்போது" + END, "அப்போ"),
    (WORD + "ஏனென்றால்" + END, "ஏன்னா"), (WORD + "அல்லது" + END, "இல்லன்னா"), (WORD + "வரை" + END, "வரைக்கும்"), (WORD + "அதன்" + END, "அதோட"), (WORD + "இதன்" + END, "இதோட"), (r"வேண்டும்" + END, "வேணும்"), (r"வேண்டாம்" + END, "வேணாம்"),
    (WORD + "பதினைந்து" + END, "பதினஞ்சு"), (WORD + "ஐந்து" + END, "அஞ்சு"), (WORD + "மூன்று" + END, "மூணு"), (WORD + "ஒன்று" + END, "ஒண்ணு"), (WORD + "நின்று" + END, "நின்னு"),
    (r"அடர் பழுப்பு", "டார்க் பிரவுன்"), (r"வெளிர் பழுப்பு", "லைட் பிரவுன்"), (WORD + "பழுப்பு" + END, "பிரவுன்"), (WORD + "நிறமான" + END, "கலர்"), (WORD + "நிறம்" + END, "கலர்"), (r"ஒரே சீரான", "ஒரே மாதிரி"), (WORD + "மென்மையாக", "சாஃப்ட்டாக"),
    (r"([”\"]) என்று" + END, r"\1ன்னு"), (r" என்று சொல்", "ன்னு சொல்"), (WORD + "இரண்ட", "ரெண்ட"), (WORD + "நான்கு" + END, "நாலு"), (r"ாயிற்று" + END, "ாச்சு"), (r"வில்லை" + END, "லை"), (r"ாமல்" + END, "ாம"), (r"க்கொள்ளுங்கள்" + END, "க்கோங்க"), (WORD + "வாருங்கள்" + END, "வாங்க"),
    # endings: what somebody should do
    (r"([ைி])த்துவிடு", r"\1ச்சிடு"), (r"துவிடு", "துடு"), (r"ிவிடு", "ிடு"), (r"([ைி])யுங்கள்" + END, r"\1ங்க"), (r"ுங்கள்" + END, "ுங்க"), (r"தீர்கள்" + END, "தீங்க"), (WORD + "திறங்கள்" + END, "திறங்க"),
    # endings: what is happening
    (r"இருக்கிறது" + END, "இருக்கு"), (r"இருக்கிறதா" + END, "இருக்கா"), (r"ருக்கிறேன்" + END, "ருக்கேன்"), (r"ஆகிறது" + END, "ஆகுது"), (r"செய்கிறது" + END, "செய்யுது"), (r"போகிறது" + END, "போகுது"), (r"ல்கிறது" + END, "ல்லுது"), (r"[ட்]*ட்கிறது" + END, "க்குது"), (r"க்கிறது" + END, "க்குது"), (r"ுகிறது" + END, "ுது"), (r"([ைி])கிறது" + END, r"\1யுது"), (r"ுகிறதா" + END, "ுதா"), (r"([ைி])கிறதா" + END, r"\1யுதா"), (r"ுகிறேன்" + END, "ுறேன்"),
    # sounds
    (r"வைத்த", "வச்ச"), (r"([ைி])த்து", r"\1ச்சு"), (r"([ைி])ந்து", r"\1ஞ்சு"), (r"([ைி])ந்த", r"\1ஞ்ச"), (r"ற்ற", "த்த"), (r"ாக[க்ச்ப்த்]*" + END, "ா"),
]]
HINDI_DO = {"डालें": "डालिए", "करें": "कीजिए", "दें": "दीजिए", "लें": "लीजिए", "रखें": "रखिए", "रहें": "रहिए", "चलाएँ": "चलाइए", "भूनें": "भूनिए", "मिलाएँ": "मिलाइए", "जलाएँ": "जलाइए", "निकालें": "निकालिए", "लगाएँ": "लगाइए",
            "पलटें": "पलटिए", "पकाएँ": "पकाइए", "बनाएँ": "बनाइए", "उबालें": "उबालिए", "खोलें": "खोलिए", "ढकें": "ढकिए", "पिघलाएँ": "पिघलाइए", "रुकें": "रुकिए", "फैलाएँ": "फैलाइए", "दबाएँ": "दबाइए", "देखें": "देखिए", "बोलें": "बोलिए", "हटाएँ": "हटाइए", "धोएँ": "धोइए", "छुएँ": "छुइए"}
DEVA = "\u0900-\u0963\u0970-\u097F"
HINDI = [(re.compile(a), b) for a, b in [
    (r"कृपया ", ""), (r"गहरा भूरा", "डार्क ब्राउन"), (r"हल्का भूरा", "लाइट ब्राउन"), (rf"(?<![{DEVA}])भूरा(?![{DEVA}])", "ब्राउन"), (rf"(?<![{DEVA}])मध्यम(?![{DEVA}])", "मीडियम"), (rf"(?<![{DEVA}])आँच(?![{DEVA}])", "गैस"), (rf"(?<![{DEVA}])मिश्रण(?![{DEVA}])", "मिक्स"),
    (rf"(?<![{DEVA}])न (?=({'|'.join(HINDI_DO)})(?![{DEVA}]))", "मत "),
]]
HINDI_WORD = re.compile(rf"(?<![{DEVA}])({'|'.join(HINDI_DO)})(?=\s*([।.,!”]|$|और (?!.*जब तक)|[{DEVA}]))(?![{DEVA}])")
ENGLISH = [(re.compile(rf"\b{a}\b"), b) for a, b in [
    ("does not", "doesn't"), ("Do not", "Don't"), ("do not", "don't"), ("did not", "didn't"), ("cannot", "can't"), ("is not", "isn't"), ("are not", "aren't"), ("It is", "It's"), ("it is", "it's"), ("I am", "I'm"), ("I have lost", "I've lost"),
    ("That is", "That's"), ("that is", "that's"), ("You are", "You're"), ("you are", "you're"), ("I will", "I'll"), ("will not", "won't"), ("Let us", "Let's")]]
PLEASE = {"kn-IN": "ದಯವಿಟ್ಟು ", "te-IN": "దయచేసి ", "ml-IN": "ദയവായി ", "mr-IN": "कृपया ", "bn-IN": "দয়া করে ", "gu-IN": "કૃપા કરીને ", "pa-IN": "ਕਿਰਪਾ ਕਰਕੇ ", "od-IN": "ଦୟାକରି "}      # said by a machine, not by a friend

# For the voice model, next to the language it answers in: written by people who talk, not by a book
HOW = {
    "ta-IN": "spoken Tamil as at home: போடுங்க, ஊத்துங்க, குறைச்சிடுங்க, ஆயிடுச்சு, இருக்கு, இல்ல, கொஞ்ச நேரம், தண்ணி, நல்லா. Never written Tamil: not போடுங்கள், ஊற்றவும், ஆகிவிட்டது, இருக்கிறது, இல்லை, சிறிது நேரம்.",
    "hi-IN": "spoken Hindi as at home: डालिए, चलाते रहिए, गैस धीमी कर दीजिए, हो गया, थोड़ा सा, बस दो मिनट. Never textbook Hindi: not डालें, कृपया, मिश्रण, पश्चात, आवश्यक.",
    "kn-IN": "spoken Kannada as at home: ಹಾಕಿ, ಸ್ವಲ್ಪ, ಗ್ಯಾಸ್ ಸಣ್ಣ ಮಾಡಿ, ಆಯ್ತು, ಚೆನ್ನಾಗಿ. Never written Kannada: not ಸೇರಿಸಿರಿ, ಆಗಿದೆ, ದಯವಿಟ್ಟು, ನಂತರದಲ್ಲಿ.",
    "te-IN": "spoken Telugu as at home: వేయండి, కొంచెం, మంట తగ్గించండి, అయిపోయింది, బాగా. Never written Telugu: not చేర్చవలెను, దయచేసి, అనంతరం.",
    "ml-IN": "spoken Malayalam as at home: ഇടൂ, ഒഴിക്കൂ, കുറച്ച്, തീ കുറയ്ക്കൂ, ആയി, നന്നായി. Never written Malayalam: not ചേർക്കേണ്ടതാണ്, ദയവായി, തുടർന്ന്.",
    "mr-IN": "spoken Marathi as at home: घाला, थोडंसं, गॅस बारीक करा, झालं, छान. Never written Marathi: not टाकावे, कृपया, त्यानंतर.",
    "bn-IN": "spoken Bengali as at home: দিন, একটু, আঁচ কমিয়ে দিন, হয়ে গেছে, ভালো করে. Never written Bengali: not প্রদান করুন, অনুগ্রহ করে, অতঃপর.",
    "gu-IN": "spoken Gujarati as at home: નાખો, થોડું, ગેસ ધીમો કરો, થઈ ગયું, સરસ. Never written Gujarati: not ઉમેરવું, કૃપા કરીને, ત્યારબાદ.",
    "pa-IN": "spoken Punjabi as at home: ਪਾਓ, ਥੋੜ੍ਹਾ ਜਿਹਾ, ਗੈਸ ਹੌਲੀ ਕਰੋ, ਹੋ ਗਿਆ, ਚੰਗੀ ਤਰ੍ਹਾਂ. Never written Punjabi: not ਕਿਰਪਾ ਕਰਕੇ, ਉਪਰੰਤ, ਸ਼ਾਮਲ ਕਰੋ.",
    "od-IN": "spoken Odia as at home: ପକାନ୍ତୁ, ଟିକିଏ, ନିଆଁ କମାନ୍ତୁ, ହୋଇଗଲା, ଭଲ କରି. Never written Odia: not ଦୟାକରି, ତତ୍ପରେ, ଯୋଗ କରନ୍ତୁ.",
    "en-IN": "everyday spoken English as in an Indian home: it's, don't, just a bit more, almost there, stir it now and then. Never stiff: not \"do not\", \"kindly\", \"the mixture should be\".",
}


# The time that is left, in the words to say it with. In Tamil the voice model took another number than the one it was given.
NUMBERS = {"en-IN": "one two three four five six seven eight nine ten".split(), "ta-IN": "ஒரு ரெண்டு மூணு நாலு அஞ்சு ஆறு ஏழு எட்டு ஒன்பது பத்து".split()}


def left(seconds: float, lang: str) -> str:
    """"about two more minutes", or "" where the model finds the words itself, or for a time that is too long to need them."""
    n, words = max(round(seconds / 60), 1), NUMBERS.get(lang)
    if not words or n > len(words):
        return ""
    if seconds < 45:
        return "less than a minute" if lang == "en-IN" else "இன்னும் அரை நிமிஷம்"
    return f"about {words[n - 1]} more minute{'s' * (n > 1)}" if lang == "en-IN" else f"இன்னும் {words[n - 1]} நிமிஷம்"


# "Keep watching the pan." That is what the app is there for
LOOK = {"ta-IN": re.compile(r"(ன்னு|வரைக்கும்|வரை|நேரம்|தொடர்ந்து)\s(\S+\s)?பாருங்க(ள்)?[.!]?$"), "hi-IN": re.compile(r"देखते रह(िए|ें|ो)[।.!]?$"),
        "en-IN": re.compile(r"^(just )?(keep (watching|an eye|looking)|watch (for|the|it|until)|look for)\b", re.I)}


def no_watching(text: str, lang: str) -> str:
    """Without the sentences that only have the cook watch the pan. If nothing else was said, they stay."""
    if lang not in LOOK:
        return text
    kept = [s for s in re.split(r"(?<=[.!?।])\s+", text) if not LOOK[lang].search(s)]
    return " ".join(kept) or text


def _say(text: str, lang: str) -> str:
    if lang == "ta-IN":
        for rule, to in TAMIL:
            text = rule.sub(to, text)
    elif lang == "hi-IN":
        for rule, to in HINDI:
            text = rule.sub(to, text)
        text = "".join(s if s.rstrip().endswith("?") else HINDI_WORD.sub(lambda m: HINDI_DO[m[1]], s) for s in re.split(r"(?<=[।.?!])", text))
    elif lang == "en-IN":
        for rule, to in ENGLISH:
            text = rule.sub(to, text)
    else:
        text = text.replace(PLEASE.get(lang, "\0"), "")
    return text


def talk(text: str, lang: str) -> str:
    """As it is said at home. Commands in quotes are left alone, but a quote mark may still be joined to what follows it."""
    kept = []
    held = re.sub(r"“([^”]*)”", lambda m: kept.append(m[1]) or f"“{len(kept) - 1}”", text)
    return re.sub(r"“(\d+)”", lambda m: f"“{kept[int(m[1])]}”", _say(held, lang))
