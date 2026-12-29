"""Opening a page by voice: "open the inventory", "open the milk products", "show me South Indian food", "go back".

What is said this plainly needs no model: every word has to be an order, a filler or the name of a place, so a question such as
"how much milk is left" never opens anything. A kitchen is full of talk that sounds nearly the same ("open the milk", "it is sweet",
"show me the rice"), so a word that is also food counts only where it can mean nothing else: in front of the inventory, or with a word
such as "shelf" or "dishes". The names on the labels count in the cook's own language too. Whatever is said in another way is
understood by the voice model, which gets the same list of places (app/prompts/voice_open.txt)."""
from functools import lru_cache
import re

SHELVES = {
    "masala": "masalas|masala|spices|spice|spice box|masala box|masala dabba",
    "dals": "dals and pulses|dal and pulses|dals|dal|pulses|lentils|beans and lentils",
    "grains": "rice and atta|rice and flour|atta and rice|grains|flours|flour|atta",
    "dairy": "milk products|milk product|milk items|milk item|dairy products|dairy product|dairy|milk",
    "vegetables": "vegetables|vegetable|veggies|veg|sabzi|sabji",
    "fruits": "fruits|fruit",
    "oils": "oils and ghee|oil and ghee|oils|oil|ghee",
    "dryfruits": "dry fruits|dry fruit|dried fruits|nuts|dry fruits and nuts",
    "more": "tea sugar and more|tea and sugar|tea sugar|tea coffee and sugar",
}
KITCHENS = {
    "south": "south indian|south india|south", "north": "north indian|north india|north", "west": "west indian|west india|west",
    "east": "east indian|east india|east", "jain": "jain", "street": "street food|street foods|street side food|fast food|street", "vrat": "vrat|fasting|fast|upvas",
    "sweets": "sweets|sweet|desserts|dessert|mithai",
}
LISTS = {
    "breakfast": "breakfast|breakfasts", "curries": "curries and dal|curries|curry", "rice": "rice",
    "teatime": "tea and sweets|tea time|teatime", "under15": "under 15 minutes|under fifteen minutes|quick",
    "alldishes": "all dishes|all the dishes|all recipes|all the recipes|recipe list|every dish",
}
PAGES = {
    "home": "home|home page|homepage|main page|start page|something else", "search": "search|search page|reels|trending|trending now|trending dishes",
    "saved": "saved|saved dishes|saved recipes|my saved dishes|favourites|favorites", "profile": "profile|my profile",
    "new": "new chat", "inventory": "inventory|inventry|inventary|inventories|inventory page|kitchen inventory|pantry|cupboard|kitchen shelf|whole shelf|all shelves",
}
WATCH = """expired|expired items|expired things|expired products|expiring|expiring soon|about to expire|going to expire|near expiry|expiry|expiry dates|need to use first|use first|use soon|dates to watch|gone bad
एक्सपायर|एक्सपायर्ड|एक्सपायरी|मियाद खत्म|काल बाह्य|मुदत संपलेली|मुदत संपली|मुदत संपलीय|एक्सपायर हुआ|एक्सपायर हो गया|काला बाहेर|காலாவதி|காலாவதியான|காலாவதியானது|எக்ஸ்பயர்|எக்ஸ்பயர்ட்|எக்ஸ்பைர்|గడువు ముగిసిన|గడువు ముగిసింది|గడువు ముగిసినవి|ఎక్స్‌పైర్|ఎక్స్‌పైర్డ్|ఎక్స్పైరీ
ಅವಧಿ ಮುಗಿದ|ಅವಧಿ ಮುಗಿದಿದೆ|ಎಕ್ಸ್‌ಪೈರ್|ಎಕ್ಸ್‌ಪೈರಿ|കാലാവധി കഴിഞ്ഞ|കാലാവധി കഴിഞ്ഞത്|കാലാവധി കഴിഞ്ഞു|തീയതി കഴിഞ്ഞത്|തീയതി കഴിഞ്ഞ|എക്സ്പയർ|എക്സ്പയറി|মেয়াদ শেষ|মেয়াদ শেষ হয়েছে|এক্সপায়ার|এক্সপায়ারি|એક્સપાયર|એક્સપાયરી|મુદત પૂરી|મિયાદ પૂરી|ਐਕਸਪਾਇਰ|ਐਕਸਪਾਇਰੀ|ਮਿਆਦ ਖਤਮ|ଏକ୍ସପାୟାର|ଏକ୍ସପାଇରି|ମିଆଦ ଶେଷ|ମିଆଦ ସରିଛି""".replace("\n", "|")
# place key: its names. "inventory:", "group:" and "plan:" are followed by the page inside.
PLACES = {**PAGES, **{f"inventory:{k}": v for k, v in SHELVES.items()}, "inventory:first": WATCH, "inventory:scan": "scan|scanner", "inventory:add": "add by hand|write it by hand|enter by hand",
          **{f"group:{k}": v for k, v in {**KITCHENS, **LISTS}.items()}, "group:yourrecipes": "my own recipes|my own dishes|my recipes|your recipes|own recipes",
          "plan:planquick": "plans|plans for the week|week plan|weekly plan|meal plan|dinner plan|quick week", "plan:plansouth": "south indian week|south indian plan", "plan:plannorth": "north indian week|north indian plan"}

# Food and furniture that people talk about all day, and words with a second meaning. See find().
WEAK = {tuple(w.split()) for w in """masala spice spices dal dals lentils flour atta milk vegetable vegetables veg veggies sabzi sabji fruit fruits oil oils ghee nuts rice tea sugar coffee beans curry sweet sweets mithai
fast quick south north east west jain street breakfast home saved search dessert desserts trending pantry cupboard plans scan expired expiring expiry""".split()} | {("tea", "time"), ("something", "else"), ("kitchen", "shelf"), ("gone", "bad"), ("use", "first"), ("use", "soon")}

# Nobody "opens" these at home, so with that word they are shelves on the other pages too, but not in front of a recipe
OPENED = {("vegetables",), ("veggies",), ("fruits",), ("spices",), ("dals",), ("lentils",)}

# What the shelves are mostly called in the other languages, besides the label itself. English words are written as they sound.
NATIVE = {
    "inventory": "इन्वेंटरी|इन्वेंट्री|इनवेंटरी|इनवेंट्री|इन्वेन्टरी|इन्व्हेंटरी|इन्व्हेंटोरी|इन्वेंटोरी|இன்வென்டரி|இன்வென்ட்ரி|இன்வெண்டரி|இன்வென்டோரி|இன்வென்ட்டரி|ಇನ್ವೆಂಟರಿ|ಇನ್ವೆಂಟ್ರಿ|ಇನ್ವೆಂಟೋರಿ|ಇನ್ವೆಂಟರೀ|ఇన్వెంటరీ|ఇన్వెంటరి|ఇన్వెంటోరీ|ఇన్వెంట్రీ|ఇన్వెంటొరీ|ഇൻവെന്ററി|ഇൻവെൻ്ററി|ഇൻവെന്റ്ററി|ഇൻവെന്റോറി|ഇൻവെൻററി|ইনভেন্টরি|ইনভেন্টারি|ইনভেনটরি|ইনভেন্টোরি|ઇન્વેન્ટરી|ઇન્વેન્ટ્રી|ઈન્વેન્ટરી|ਇਨਵੈਂਟਰੀ|ਇਨਵੈਂਟ੍ਰੀ|ਇਨਵੈਂਟੋਰੀ|ଇନଭେଣ୍ଟୋରୀ|ଇନଭେଣ୍ଟୋରି|ଇନଭେଣ୍ଟରି|ଇନଭେଣ୍ଟ୍ରି",
    "home": "होम पेज|மெயின் பேஜ்|ஹோம் பேஜ்|హోమ్ పేజ్|ಹೋಮ್ ಪೇಜ್|ഹോം പേജ്|হোম পেজ|હોમ પેજ|ਹੋਮ ਪੇਜ|ହୋମ ପେଜ",
    "inventory:dairy": "मिल्क प्रोडक्ट|मिल्क प्रोडक्ट्स|दूध की चीज|दूध की चीजें|दूध का सामान|दूध वाला|दूध|डेयरी|दुधाचे पदार्थ|दुधाच्या पदार्थ|दुग्धजन्य पदार्थ|मिल्क|பால் பொருட்கள்|பால் பொருள்|மில்க் ப்ராடக்ட்|மில்க் ப்ராடக்ட்ஸ்|பால்|పాల పదార్థాలు|పాల ఉత్పత్తులు|పాలు|మిల్క్ ప్రొడక్ట్స్|మిల్క్ ప్రాడక్ట్స్|ಹಾಲಿನ ಪದಾರ್ಥಗಳು|ಹಾಲಿನ ಉತ್ಪನ್ನಗಳು|ಹಾಲು|ಮಿಲ್ಕ್ ಪ್ರಾಡಕ್ಟ್ಸ್|പാൽ ഉൽപ്പന്നങ്ങൾ|പാൽ സാധനങ്ങൾ|പാലുൽപ്പന്നങ്ങൾ|പാൽ|മിൽക്ക് പ്രോഡക്ട്സ്|দুধের জিনিস|দুধের পণ্য|দুগ্ধজাত পণ্য|দুধ|মিল্ক প্রোডাক্ট|মিল্ক প্রোডাক্টস|દૂધની વસ્તુઓ|દૂધની બનાવટો|દૂધ|મિલ્ક પ્રોડક્ટ|મિલ્ક પ્રોડક્ટ્સ|ਦੁੱਧ ਦੀਆਂ ਚੀਜ਼ਾਂ|ਦੁੱਧ ਵਾਲੀਆਂ ਚੀਜ਼ਾਂ|ਦੁੱਧ|ਮਿਲਕ ਪ੍ਰੋਡਕਟ|ਮਿਲਕ ਪ੍ਰੋਡਕਟਸ|କ୍ଷୀର ଜିନିଷ|କ୍ଷୀର ପଦାର୍ଥ|କ୍ଷୀର|ମିଲ୍କ ପ୍ରଡକ୍ଟ",
    "inventory:vegetables": "सब्जी|सब्जियां|सब्जियों|भाजी|भाज्या|वेजिटेबल|वेजिटेबल्स|காய்கறி|காய்கறிகள்|வெஜிடபிள்ஸ்|కూరగాయలు|వెజిటబుల్స్|ತರಕಾರಿ|ತರಕಾರಿಗಳು|പച്ചക്കറി|പച്ചക്കറികൾ|সবজি|সবজিগুলো|তরকারি|શાકભાજી|શાક|ਸਬਜ਼ੀਆਂ|ਸਬਜ਼ੀ|ପରିବା|ପନିପରିବା",
    "inventory:fruits": "फल|फलों|फळे|फळ|பழங்கள்|பழம்|పండ్లు|ಹಣ್ಣುಗಳು|ಹಣ್ಣು|പഴങ്ങൾ|পাকা ফল|ফল|ফলগুলো|ફળ|ફળો|ਫਲ|ଫଳ",
    "inventory:masala": "मसाला|मसाल्या|मसाले|मसालों|மசாலா|மசாலாக்கள்|మసాలా|మసాలాలు|ಮಸಾಲೆ|ಮಸಾಲೆಗಳು|മസാല|മസാലകൾ|মশলা|মসলা|મસાલા|ਮਸਾਲੇ|ਮਸਾਲਾ|ମସଲା",
    "inventory:dals": "दाल|दालें|दालों|डाळी|डाळ|பருப்பு|பருப்பு வகைகள்|పప్పులు|పప్పు|ಬೇಳೆ|ಬೇಳೆಗಳು|ಬೇಳೆ ಕಾಳುಗಳು|పప్పు ధాన్యాలు|పప్పులు, గింజలు|പരിപ്പ്|പയർ പരിപ്പ്|ডাল|ডাল ও কলাই|ডাল আর ছোলা|દાળ|કઠોળ|ਦਾਲ|ਦਾਲਾਂ|ਦਾਲਾਂ ਅਤੇ ਛੋਲੇ|ଡାଲି|ଡାଲି ଜାତୀୟ|ଡାଲି ଓ ବୁଟ",
    "inventory:grains": "चावल और आटा|आटा और चावल|तांदूळ आणि पीठ|அரிசி மாவு|அரிசி மற்றும் மாவு|బియ్యం పిండి|బియ్యం మరియు పిండి|ಅಕ್ಕಿ ಹಿಟ್ಟು|ಅಕ್ಕಿ ಮತ್ತು ಹಿಟ್ಟು|അരിയും മാവും|অরি ময়দা|চাল আর আটা|চাল আটা|ચોખા અને લોટ|ਚੌਲ ਅਤੇ ਆਟਾ|ଚାଉଳ ଓ ଅଟା",
    "inventory:oils": "तेल और घी|तेल घी|तेल आणि तूप|எண்ணெய் நெய்|எண்ணெய் மற்றும் நெய்|నూనె నెయ్యి|నూనెలు మరియు నెయ్యి|ಎಣ್ಣೆ ತುಪ್ಪ|ಎಣ್ಣೆ ಮತ್ತು ತುಪ್ಪ|എണ്ണയും നെയ്യും|তেল আর ঘি|তেল ঘি|તેલ અને ઘી|ਤੇਲ ਅਤੇ ਘਿਓ|ତେଲ ଓ ଘିଅ",
    "inventory:dryfruits": "ड्राई फ्रूट्स|ड्राई फ्रूट|ड्राय फ्रूट्स|सुका मेवा|सूखे मेवे|मेवे|मेवा|டிரை ஃப்ரூட்ஸ்|உலர் பழங்கள்|డ్రై ఫ్రూట్స్|ಡ್ರೈ ಫ್ರೂಟ್ಸ್|ಒಣ ಹಣ್ಣುಗಳು|ഡ്രൈ ഫ്രൂട്ട്സ്|ড্রাই ফ্রুটস|ড্রাই ফ্রুট|শুকনো ফল|ડ્રાયફ્રૂટ|ડ્રાય ફ્રૂટ્સ|સૂકો મેવો|ਡਰਾਈ ਫਰੂਟ|ਡਰਾਈ ਫਰੂਟਸ|ਸੁੱਕੇ ਮੇਵੇ|ଡ୍ରାଇ ଫ୍ରୁଟ|ଡ୍ରାଏ ଫ୍ରୁଟ୍ସ|ଶୁଖିଲା ଫଳ",
    "group:south": "साउथ इंडियन|दक्षिण भारतीय|தென்னிந்திய|தென்னிந்திய உணவு|தென்னிந்திய சமையல்|சவுத் இந்தியன்|సౌత్ ఇండియన్|దక్షిణ భారత|దక్షిణ భారతీయ|ಸೌತ್ ಇಂಡಿಯನ್|ದಕ್ಷಿಣ ಭಾರತದ|ದಕ್ಷಿಣ ಭಾರತೀಯ|സൗത്ത് ഇന്ത്യൻ|ദക്ഷിണേന്ത്യൻ|সাউথ ইন্ডিয়ান|দক্ষিণ ভারতীয়|સાઉથ ઇન્ડિયન|દક્ષિણ ભારતીય|ਸਾਊਥ ਇੰਡੀਅਨ|ਦੱਖਣੀ ਭਾਰਤੀ|ଦକ୍ଷିଣ ଭାରତୀୟ|ସାଉଥ ଇଣ୍ଡିଆନ",
    "group:north": "नॉर्थ इंडियन|नार्थ इंडियन|उत्तर भारतीय|வட இந்திய|வட இந்திய உணவு|நார்த் இந்தியன்|నార్త్ ఇండియన్|ఉత్తర భారత|ఉత్తర భారతీయ|ನಾರ್ತ್ ಇಂಡಿಯನ್|ಉತ್ತರ ಭಾರತದ|ಉತ್ತರ ಭಾರತೀಯ|നോർത്ത് ഇന്ത്യൻ|ഉത്തരേന്ത്യൻ|নর্থ ইন্ডিয়ান|উত্তর ভারতীয়|નોર્થ ઇન્ડિયન|ઉત્તર ભારતીય|ਨਾਰਥ ਇੰਡੀਅਨ|ਉੱਤਰੀ ਭਾਰਤੀ|ଉତ୍ତର ଭାରତୀୟ|ନର୍ଥ ଇଣ୍ଡିଆନ",
}

# An order to open something. The other languages are written the way speech to text writes them.
OPEN = """open|open up|show|show me|show us|go to|goto|go into|switch to|take me to|take me|bring up|let me see|let's see|lets see|i want to see|want to see|see|what is in|what's in|whats in|what do i have in|what do we have in|choose|select
kholo|kholiye|khol do|khol dijiye|dikhao|dikha do|dikhaiye|dikhana|खोलो|खोलना|खोल दो|खोल दीजिए|खोलिए|खोलिये|खोलें|खोल|दिखाओ|दिखाना|दिखा दो|दिखा दीजिए|दिखाइए|दिखाइये|दिखाएं|दिखा|ओपन|शो|उघडा|उघड|उघडून दाखवा|दाखवा|दाखव
திற|திறக்கவும்|திறங்க|திறங்கள்|திறந்து|திறந்து காட்டு|திறந்து காட்டுங்கள்|திறக்க|காட்டு|காட்டவும்|காட்டுங்க|காட்டுங்கள்|காமி|காமிங்க|ஓபன்|தெறங்க|ತೆರೆ|ತೆರೆಯಿರಿ|ತೆಗೆ|ತೆಗೆಯಿರಿ|ತೆಗಿ|ತೋರಿಸು|ತೋರಿಸಿ|ಓಪನ್|తెరువు|తెరవండి|తెరవు|తెరిచి|చూపించు|చూపించండి|చూపండి|చూపు|ఓపెన్
തുറക്കൂ|തുറക്കുക|തുറക്ക്|തുറന്ന്|തുറക്കാമോ|കാണിക്കൂ|കാണിക്കുക|കാണിക്ക്|കാണിച്ചു|കാണിക്കാമോ|ഓപ്പൺ|ഓപ്പൻ|খোলো|খুলুন|খোল|খুলে|খুলে দাও|দেখাও|দেখান|ওপেন|ખોલો|ખોલ|ખોલી દો|બતાવો|બતાવ|ઓપન|ਖੋਲ੍ਹੋ|ਖੋਲੋ|ਖੋਲ੍ਹ ਦਿਓ|ਖੋਲ ਦਿਓ|ਦਿਖਾਓ|ਵਿਖਾਓ|ਓਪਨ|ଖୋଲ|ଖୋଲନ୍ତୁ|ଖୋଲିଦିଅ|ଦେଖାଅ|ଦେଖାନ୍ତୁ|ଓପନ""".replace("\n", "|")
ASK = """what is|what's|whats|what are|what should i|what shall i|what has|what have|what|which|which one|anything|any|kya|kaun sa
क्या|कौन सा|कौन सी|कौन से|कुछ|काय|कोणते|कोणती|எது|எதுவும்|என்ன|எவை|ఏది|ఏవి|వేటి|దేని|ఏమి|ఏమైనా|ಯಾವುದು|ಯಾವುದರ|ಏನು|ಯಾವ|ಯಾವುದಾದರೂ|ഏത്|ഏതാണ്|ഏതൊക്കെ|എന്ത്|എന്താണ്|কী|কি|কোনটা|কোনটার|কোন|কোনগুলো|શું|કયું|કઈ|ਕੀ|ਕਿਹੜਾ|ਕਿਹੜੀ|କଣ|କେଉଁ|କେଉଁଟା|କାହାର""".replace("\n", "|")      # opens only the page of dates: "what is dal?" is a question for the voice
CLOSE = "close|shut|बंद करो|बंद कर दो|बंद करें|बंद करा|மூடு|மூடவும்|மூடுங்கள்|ಮುಚ್ಚಿ|ಮುಚ್ಚು|మూసెయ్|మూసెయ్యి|మూసివేయండి|അടയ്ക്കൂ|അടയ്ക്കുക|বন্ধ করো|বন্ধ করুন|બંધ કરો|ਬੰਦ ਕਰੋ|ବନ୍ଦ କର|ବନ୍ଦ କରନ୍ତୁ"
BACK = """go back|back|previous page|last page|step back|piche jao|peeche jao|wapas jao|wapas|वापस|वापस जाओ|वापस जाएं|वापस चलो|पीछे|पीछे जाओ|मागे|मागे जा|मागे या|परत जा|பின்னால் போ|பின்னால்|பின்னாடி போ|திரும்பி போ|பின்னால் செல்|ಹಿಂದೆ ಹೋಗು|ಹಿಂದೆ ಹೋಗಿ|ಹಿಂದೆ|ವಾಪಸ್ ಹೋಗಿ|వెనక్కి వెళ్ళు|వెనక్కి వెళ్లు|వెనక్కి వెళ్ళండి|వెనక్కి వెళ్లండి|వెనక్కి
പിന്നോട്ട് പോകൂ|പിന്നോട്ട്|തിരികെ പോകൂ|തിരികെ|പുറകോട്ട് പോകൂ|ফিরে যাও|ফিরে যান|পেছনে যাও|পিছনে যাও|પાછા જાઓ|પાછા|પાછળ જાઓ|ਵਾਪਸ ਜਾਓ|ਵਾਪਸ|ਪਿੱਛੇ ਜਾਓ|ପଛକୁ ଯାଅ|ପଛକୁ ଯାଆନ୍ତୁ|ଫେରିଯାଅ|ଫେରନ୍ତୁ|பேக்|बैक""".replace("\n", "|")
SCROLL = {"down": "scroll down|scroll|show more|show me more|further down|और दिखाओ|नीचे|नीचे जाओ|கீழே|கீழே போ|ಕೆಳಗೆ|ಕೆಳಗೆ ಹೋಗಿ|కిందికి|కిందకి|താഴേക്ക്|নিচে|নিচে যাও|નીચે|નીચે જાઓ|ਹੇਠਾਂ|ତଳକୁ|खाली", "up": "scroll up|go up|further up|ऊपर|ऊपर जाओ|மேலே|மேலே போ|ಮೇಲೆ|ಮೇಲೆ ಹೋಗಿ|పైకి|മുകളിലേക്ക്|উপরে|ઉપર|ਉੱਪਰ|ଉପରକୁ|वर"}
REEL = {"next": "next|next one|next video|next reel|अगला|आगे|அடுத்து|அடுத்தது|ಮುಂದೆ|ಮುಂದಿನದು|తర్వాత|తరువాత|അടുത്തത്|পরেরটা|આગળ|ਅਗਲਾ|ପରବର୍ତ୍ତୀ", "before": "previous|previous one|previous video|previous reel|last video|पिछला|முந்தையது"}
# What a button on this very page does. "take" and "read" are on the page that reads a label, "save" on a dish and on a form.
ACTS = {"take": "take the photo|take a photo|take photo|take the picture|take a picture|take picture|take it|click|click photo|click a photo|click the photo|capture|फोटो लो|फोटो लें|फोटो खींचो|फोटो घ्या|போட்டோ எடு|படம் எடு|ఫోటో తీయండి|ఫోటో తీయి|ಫೋಟೋ ತೆಗೆಯಿರಿ|ಫೋಟೋ ತೆಗೆ|ഫോട്ടോ എടുക്കൂ|ছবি তোলো|ছবি তুলুন|ફોટો પાડો|ફોટો લો|ਫੋਟੋ ਲਓ|ਫੋਟੋ ਖਿੱਚੋ|ଫଟୋ ନିଅ|ଫଟୋ ଉଠାଅ",
        "read": "read the label|read label|read it|read this", "save": "save|save it|save this|add it|add to my kitchen|सेव करो|सेव करें|सेव्ह करा|சேமி|சேமிக்கவும்|సేవ్ చేయండి|సేవ్ చేయి|ಸೇವ್ ಮಾಡಿ|സേവ് ചെയ്യൂ|সেভ করো|সেভ করুন|સેવ કરો|ਸੇਵ ਕਰੋ|ସେଭ କର"}
FILL = set("""a an the my our me us to of in on at for from all and then now next also with okay ok hey hi hello so um uh yes yeah just can could you will would should i want need culnisense like lets let's go
only full whole other list there here again karo kar do dena de zara please na ji ko ka ki ke mein se wala wale wali jao chalo aur
कृपया प्लीज जरा करो करिए करना कर दो दीजिए दें को का की के में से पे पर और अब फिर मेरी मेरा मेरे मुझे वाला वाले वाली जी तो ना जाओ चलो है हैं हुआ हुई हुए गया गई गए हो करें करा ला चे ची चा च्या आणि मला माझी माझे आता आहे आहेत झाले झाली झालंय झालेय झालेलं जा कप्पा சாதனம் பண்ணு பண்ணுங்க பண்ணுங்கள் செய் செய்யுங்க என் என்னோட எனக்கு ஐ மற்றும் இப்போ இப்போது தயவுசெய்து கொஞ்சம் போ உள்ள ஆகி ஆயிடுச்சு ஆயிருக்கு
ಮಾಡು ಮಾಡಿ ನನ್ನ ನನಗೆ ಮತ್ತು ಈಗ ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಆಗಿದೆ ಇದೆ ಹೋಗಿ చేయి చెయ్యి చేయండి చెయ్యండి నా నాకు మరియు ఇప్పుడు దయచేసి కొంచెం అయింది అయ్యాయి ഒന്ന് ചെയ്യൂ ചെയ്യുക ചെയ്യാമോ എന്റെ എനിക്ക് പിന്നെ ഇപ്പോൾ ദയവായി ആയത് আমার আমাকে এবং আর এখন একটু দয়া করে করো করুন কর হয়েছে গেছে દો જરા કરો કર મારી મારું મારા મને અને હવે કૃપા કરીને થયું થયેલું છે થઈ ગયું ਕਰੋ ਦਿਓ ਮੇਰੀ ਮੇਰਾ ਮੈਨੂੰ ਅਤੇ ਹੁਣ ਜੀ ਹੋਇਆ ਹੋ ਗਿਆ ਹੈ ਕਿਰਪਾ ਕਰਕੇ କର କରନ୍ତୁ ମୋର ମୋତେ ଏବଂ ଓ ଏବେ ଦୟାକରି ହୋଇଛି
யை யைத் லை ను ని యను యని ಅನ್ನು ನ್ನು ಯನ್ನು യെ യിൽ টা টি ને ନୁ କୁ""".split())
SAYS = {"is", "are", "was"}                            # tells or asks something, so it is no order
THIS = {"this", "that", "these", "those", "it", "its", "it's", "that's"}      # something in their hands
SHELF = set("""shelf shelves section sections compartment rack box boxes category categories part page product products item items things stuff kitchen
शेल्फ सेक्शन डिब्बा डिब्बे सामान चीजें चीज प्रोडक्ट प्रोडक्ट्स पेज कप्पा वस्तू ஷெல்ஃப் பிரிவு பொருட்கள் பொருள் பகுதி பேஜ் ಶೆಲ್ಫ್ ವಿಭಾಗ ಪದಾರ್ಥಗಳು ವಸ್ತುಗಳು ಸಾಮಾನು ಪೇಜ್ షెల్ఫ్ విభాగం వస్తువులు పేజ్ ഷെൽഫ് വിഭാഗം സാധനങ്ങൾ പേജ് তাক জিনিস জিনিসগুলো বিভাগ পেজ શેલ્ફ વસ્તુઓ વિભાગ ખાનું પેજ ਸ਼ੈਲਫ ਚੀਜ਼ਾਂ ਸਮਾਨ ਪੇਜ ଥାକ ଜିନିଷ ପେଜ""".split())
DISHES = set("""food foods dish dishes cuisine cuisines recipe recipes meals style video videos reel khana खाना डिश डिशेज रेसिपी व्यंजन पकवान पदार्थ जेवण உணவு உணவுகள் சமையல் ரெசிபி டிஷ் வகைகள் ಅಡುಗೆ ಅಡುಗೆಗಳು ರೆಸಿಪಿ ಊಟ ತಿಂಡಿಗಳು ఆహారం వంటకాలు వంటలు రెసిపీ రెసిపీలు ఫుడ్ ഭക്ഷണം വിഭവങ്ങൾ റെസിപ്പി രുചികൾ
রান্না খাবার রেসিপি પદ વાનગીઓ વાનગી રેસિપી ખાવાનું ਖਾਣਾ ਪਕਵਾਨ ਰੈਸਿਪੀ ଖାଦ୍ୟ ରୋଷେଇ ରେସିପି""".split())
INDIC = re.compile(r"[\u0900-\u0D7F]")
CHILLU = {"ന്\u200d": "ൻ", "ര്\u200d": "ർ", "ല്\u200d": "ൽ", "ള്\u200d": "ൾ", "ണ്\u200d": "ൺ", "ൻ്റ": "ന്റ", "ൻറ": "ന്റ"}
# Indian languages put endings on a word, such as the "ஐ" of "இன்வென்டரியை". In the north they are few; in the south, where they are many, any short one counts.
NORTH = re.compile(r"(?:[ािीेोंाां]|ें|ों|ियां|यां|ांच?[ीाे]?|ला|त|ात|मध्ये|[ाे]?च[ीाे]|[ाे]?च्या|ांच्या"
                   r"|ট[াি]|র|ের|কে|তে|ে|গুলো|গুলি|গুলোর|ন[ીુાો]ં?|ની|ને|માં|ઓ|ો|ਾਂ|ੇ|ੀ|ਂ|ର|କୁ|ରେ|ଟ[ାି]|ଗୁଡିକ)+$")


def plain(text: str) -> list[str]:
    """The words, without what is written now in one way and now in another: the dot under a letter, joiners, ँ or ं."""
    text = text.lower().replace("’", "'")
    for old, new in CHILLU.items():
        text = text.replace(old, new)
    text = re.sub("[\u093c\u09bc\u0a3c\u0abc\u0b3c\u200b-\u200d]", "", re.sub("[\u0958-\u095f]", lambda m: "कखगजडढफय"[ord(m[0]) - 0x958], text)).replace("ँ", "ं")
    text = re.sub(r"(?<=[a-z])(?=[\u0900-\u0D7F])", " ", text)                    # "inventoryஐ"
    return re.sub(r"[^\w\s'\u0900-\u0963\u0966-\u0D7F]|_", " ", text.translate({0x9df: "য", 0x9dc: "ড", 0x9dd: "ঢ", 0xa36: "ਸ", 0xa5b: "ਜ", 0xa5e: "ਫ", 0xa33: "ਲ"})).split()


def _table(rows: dict[str, str]) -> dict[tuple[str, ...], str]:
    return {tuple(plain(name)): key for key, names in rows.items() for name in names.split("|") if plain(name)}


FILL, SHELF, DISHES = ({w for x in group for w in plain(x)} for group in (FILL, SHELF, DISHES))
ORDERS = _table({"open": OPEN, "ask": ASK, "close": CLOSE, "back": BACK, "go home": "go home|go home page|cook something else", **SCROLL, **ACTS})
STEPS = _table({"down": REEL["next"], "up": REEL["before"]})
KITCHEN = {("rice",): "inventory:grains", ("tea",): "inventory:more", ("sugar",): "inventory:more", ("coffee",): "inventory:more", ("beans",): "inventory:dals"}


@lru_cache(maxsize=64)
def _names(labels: tuple[tuple[str, str], ...]) -> dict[tuple[str, ...], str]:
    return {**_table(dict(labels)), **_table(NATIVE), **_table(PLACES)}


def _by_size(table, _kept={}) -> dict[int, dict]:
    """The names of one word, of two, …, each found by the start of the last word."""
    if id(table) not in _kept:
        out: dict[int, dict] = {}
        for k, v in table.items():
            if INDIC.match(k[-1]) and len(k[-1]) > 2:
                out.setdefault(len(k), {}).setdefault((k[:-1], k[-1][:2]), []).append((k[-1], v))
        if len(_kept) > 200:
            _kept.clear()
        _kept[id(table)] = (table, out)                # the table is kept too, so that its id stays its own
    return _kept[id(table)][1]


def _match(table, part: tuple[str, ...]) -> tuple[str, tuple[str, ...]] | None:
    if part in table:
        return table[part], part
    said = part[-1]
    for word, key in _by_size(table).get(len(part), {}).get((part[:-1], said[:2]), ()):
        stem = word if re.match(r"[^\W\d_]$", word[-1]) else word[:-1]         # without its last sign
        for base in {word, stem, word[:-1] if len(word) > 4 else word}:
            tail = said[len(base):]
            if len(base) > 1 and said.startswith(base) and len(said) - len(word) < 6 and (not tail or ord(said[0]) >= 0xB80 or NORTH.match(tail)):
                return key, (*part[:-1], word)
    return None


def _loose(word: str, table: set[str]) -> bool:
    return word in table or bool(INDIC.match(word)) and any(len(w) > 3 and word.startswith(w if len(w) < 5 else w[:-1]) and len(word) - len(w) < 6 for w in table)


def find(text: str, page: str = "", labels: dict[str, str] | None = None) -> str:
    """The place that is meant, or "". page is where the cook is now ("inventory:dairy"), labels the names of places in their language."""
    words = plain(text)
    if not 0 < len(words) <= 14 or words[:2] == ["see", "you"]:
        return ""
    names = _names(tuple(sorted((labels or {}).items())))
    inside, dish, stove = page.startswith("inventory"), page in ("dish", "done"), page.startswith("cooking")
    if page == "search:reel" and (step := STEPS.get(tuple(words))):
        return step
    hits, orders, loose, n = [], [], [], 0                                       # places, orders, and the other words
    while n < len(words):
        for size in range(min(6, len(words) - n), 0, -1):
            part = tuple(words[n:n + size])
            if part not in names and (order := _match(ORDERS, part)):
                orders.append(order[0])
            elif place := _match(names, part) or (part in KITCHEN and ("", part)):
                hits.append(place)
            elif size > 1:
                continue
            elif kind := next((k for k, table in (("dishes", DISHES), ("shelf", SHELF)) if _loose(part[0], table)), ""):
                loose += [kind, part[0]]
            elif part[0] in FILL | SAYS | THIS:
                loose.append(part[0])
            else:
                continue
            n += size
            break
        else:
            return ""                                                            # something else was said: the voice model decides
    loose, orders = set(loose), set(orders)
    on_shelf = "shelf" in loose or any(p == "inventory" and w not in WEAK for p, w in hits)
    as_dish = "dishes" in loose
    told, held = bool(loose & SAYS), bool(loose & THIS)
    places = [(KITCHEN[w], w) if w in KITCHEN and (on_shelf or inside) and not (as_dish and "shelf" not in loose) else (p, w) for p, w in hits]
    if any(not p for p, _ in places):
        return ""                                                                # "tea is ready"
    if not stove:
        if {"take", "read", "save"} & orders and {p for p, _ in places} - {"inventory"}:
            return ""
        if (act := next((a for a in ACTS if a in orders), "")):
            return act if works(act, page) else ""
        if not places and not told and (not held or "close" in orders):
            if "close" in orders:
                return "back" if inside or page.count(":") and ("dishes" in loose or "page" in loose) or dish and loose & {"page", "recipe"} else ""
            for order in ("down", "up", "back"):
                if order in orders:
                    return order
            if "go home" in orders:
                return "home"
            if "open" in orders and loose & {"recipes", "dishes", "cuisines"}:
                return "home" if "cuisines" in loose else "" if dish else "group:alldishes"
    if not places:
        return "home" if stove and "go home" in orders else ""
    if "close" in orders:
        return "home" if inside and {p for p, _ in places} == {"inventory"} else "back" if inside else ""
    order = "open" in orders or bool(orders & {"back", "go home"})
    if any(p == "inventory:scan" for p, _ in places):
        return "" if stove or dish or told or len(places) > 1 and not on_shelf else "inventory:scan"
    place, name = next(((p, w) for p, w in reversed(places) if ":" in p), places[-1])      # "open the inventory, open the milk products"
    weak = name in WEAK or (len(name) == 1 and place.startswith("inventory:") and bool(INDIC.match(name[0])))
    if stove:                                                                    # there "open the cupboard" is said to somebody else
        return place if order and not (told or held) and (place == "home" or place == "inventory" and not weak) else ""
    if place == "inventory:first":
        if held or len({p for p, _ in places if p != "inventory"}) > 1:
            return ""                                                            # "the milk is expired", "is this expired"
        expiry = bool(re.search("expir|एक्सपा|காலாவதி|எக்ஸ்ப|గడువు|ఎక్స్|ಅವಧಿ|ಎಕ್ಸ್|കാലാവധി|തീയതി|എക്സ്|মেয়াদ|মেযাদ|এক্সপা|એક્સપા|મુદત|ਐਕਸ|ਮਿਆਦ|ଏକ୍ସ|ମିଆଦ|मियाद|मुदत", " ".join(name)))
        return place if inside and not told or order or expiry and ("ask" in orders or not told and (len(name) > 1 or "shelf" in loose)) and not dish else place if inside and "ask" in orders else ""
    if "ask" in orders or told or held and (weak or not order):
        return ""                                                                # "what should I use first?" in front of a recipe is about the recipe
    if place.startswith("inventory:"):
        weak = weak and not (name in OPENED and "open" in words and not dish)
        if as_dish and not on_shelf or weak and not (inside or on_shelf):        # "vegetable dishes", "open the milk"
            return ""
        return place if order or inside and (not weak or len(words) > 1 or name[0].endswith("s")) else ""
    if place == "inventory":
        return place if order and not (weak and dish) or not weak and not loose - {"the", "my", "our", "please", "okay", "ok", "page", "kitchen", "now", "hey", "culnisense"} else ""
    if weak and dish and place.startswith("group:") and not as_dish:             # "show me the rice" in front of a recipe
        return ""
    return place if order or not dish and page and (not weak and len(name) > 1 or as_dish or place == "search" and len(words) == 1) else ""


PRESS = set("""press click tap touch hit push select choose pick tick check mark button option on switch turn दबाओ दबाएं दबाइए दबा क्लिक टैप चुनो चुनें चुनिए बटन करो करें दाबा दाब निवडा बटण
கிளிக் அழுத்து அழுத்துங்கள் அமுக்கு டேப் தேர்ந்தெடு பட்டன் பண்ணு பண்ணுங்க செய் ಒತ್ತಿ ಒತ್ತು ಕ್ಲಿಕ್ ಆಯ್ಕೆ ಮಾಡಿ ಮಾಡು ಬಟನ್ నొక్కు నొక్కండి క్లిక్ ఎంచుకో బటన్ చేయి చేయండి
അമർത്തൂ അമർത്തുക ക്ലിക്ക് തിരഞ്ഞെടുക്കൂ ബട്ടൺ ചെയ്യൂ চাপো টিপুন ক্লিক বোতাম করো করুন દબાવો ક્લિક બટન કરો ਦਬਾਓ ਕਲਿੱਕ ਬਟਨ ਕਰੋ ଦବାନ୍ତୁ କ୍ଲିକ୍ ବଟନ କରନ୍ତୁ""".split())
ORDER = {w for said, order in ORDERS.items() if order == "open" for w in said} - {"what", "is", "in", "do", "have", "i"}


def button(text: str, names: list[str], page: str = "") -> int:
    """Which button of the page is meant, counted from 0, or -1. Its whole name has to be said, and nothing else but an order to press or open it: "milk products" is a shelf, not the milk."""
    said, best = plain(text), (0, -1)
    if not said or len(said) > 14:
        return -1
    for n, name in enumerate(names):
        words = plain(name)
        for at in range(len(said) - len(words) + 1 if words else 0):
            rest = said[:at] + said[at + len(words):]
            if said[at:at + len(words)] != words or any(w not in PRESS | ORDER | FILL | THIS for w in rest):
                continue
            # a bare name is an order only where it can be nothing else: two words, or a product on its own shelf
            if (len(words) > 1 or page.startswith("inventory:") or any(w in PRESS | ORDER for w in rest)) and len(words) > best[0]:
                best = (len(words), n)
    return best[1]


MAKE = {w for x in """make cook prepare start brew try making cooking recipe page dish
बनाओ बनाइए बनाना बनाएं बनाते बनानी बनाने पकाओ पकाना पकाएं शुरू चालू है हैं रेसिपी बनवा बनवूया बनवायचा बनवायची बनवायचं करूया
செய்யலாம் செய்யணும் செய்ய செய் செய்யுங்க போடலாம் போடு போடணும் போடுங்க பண்ணலாம் பண்ணணும் சமைக்கலாம் சமைக்கணும் சமை ஆரம்பி ரெசிபி வேணும்
చేద్దాం చేయాలి పెడదాం పెట్టు వండుదాం వండాలి మొదలుపెట్టు కావాలి రెసిపీ ಮಾಡೋಣ ಮಾಡಬೇಕು ಶುರು ಬೇಕು ಅಡುಗೆ ರೆಸಿಪಿ
ഉണ്ടാക്കാം ഉണ്ടാക്കണം ഉണ്ടാക്കൂ ഇടാം വേണം തുടങ്ങാം റെസിപ്പി বানাও বানাব বানাবো বানাতে রাঁধব রান্না চাই শুরু রেসিপি
બનાવો બનાવીએ બનાવવી બનાવવું બનાવવા શરૂ રેસિપી ਬਣਾਓ ਬਣਾਉਣੀ ਬਣਾਉਣਾ ਬਣਾਈਏ ਸ਼ੁਰੂ ਰੈਸਿਪੀ ବନାଅ ବନାଇବା ରାନ୍ଧିବା ଆରମ୍ଭ ରେସିପି""".split() for w in plain(x)}


def named_dish(text: str, names: dict[tuple[str, ...], str], page: str = "") -> tuple[str, bool]:
    """The dish whose name was said (the longest one), and whether the rest of the sentence is only an order to cook or open it: "make tea", "चाय बनाओ".
    names: {the words of a name, in any language: the English name}. In the inventory "open the tea" is the packet."""
    said, best = plain(text), ()
    for n in range(min(5, len(said)), 0, -1):
        if best := next(((names[tuple(said[i:i + n])], said[:i] + said[i + n:]) for i in range(len(said) - n + 1) if tuple(said[i:i + n]) in names), ()):
            break
    if not best:
        return "", False
    dish, rest = best
    opens = not page.startswith("inventory") and any(w in ORDER for w in rest)
    return dish, (opens or any(w in MAKE for w in rest)) and all(w in MAKE | FILL or opens and w in ORDER for w in rest)


def bare_order(text: str) -> str:
    """"press add by hand" without the word for pressing."""
    return " ".join(w for w in plain(text) if w not in PRESS - FILL)


def works(act: str, page: str) -> bool:
    """Whether the page has the button that this order is for."""
    return page.startswith(("inventory:add", "inventory:edit", "dish", "search:")) if act == "save" else page == "inventory:scan"


# What the screen tells the cook to say must be understood in every language, and without the voice model. So the words are read out of the
# screen texts themselves: the phrases in “quotes”, in their order, and the words on the buttons. "open x" is a place, the others are intents.
QUOTED = {"saystart": ["start"], "camsay": ["start"], "sayresume": ["resume"], "yesno": ["no", "next"], "sayopen": ["open inventory", "open group:south"],
          "sayshelf": ["open inventory:dairy", "open inventory:first", "open back"]}
BUTTONS = {"start": "start", "cookthis": "start", "resume": "resume", "continue": "resume", "nextshort": "next", "rep": "repeat", "again": "open home",
           "invtake": "open take", "invread": "open read", "invhand": "open inventory:add", "invsave": "open save", "save": "open save"}
# At the stove only what stands there counts, because "it's done" and "start" are said about many things. The page is "cooking:unsure" while
# the app asks if the step is done, and "cooking:held" while it is paused.
STOVE = {"cooking": {"nextshort", "rep"}, "cooking:unsure": {"nextshort", "rep", "yesno"}, "cooking:held": {"nextshort", "rep", "sayresume", "resume"}}


def phrases(texts: dict[str, str]) -> dict[tuple[str, ...], dict[str, str]]:
    """{the words: {key of the text: meaning}}. texts: the screen texts by key, in one language."""
    out: dict[tuple[str, ...], dict[str, str]] = {}
    for key, means in QUOTED.items():
        said = re.findall("[“„\"«]([^”“\"»]+)[”“\"»]", texts.get(key) or "")
        for phrase, meaning in zip(said, means) if len(said) == len(means) else ():
            out.setdefault(tuple(plain(phrase)), {})[key] = meaning
    for key, meaning in BUTTONS.items():
        if words := tuple(plain(texts.get(key) or "")):
            out.setdefault(words, {})[key] = meaning
    return out


def offered(text: str, page: str, table: dict[tuple[str, ...], dict[str, str]]) -> str:
    """What this means if it is, word for word, a phrase that the screen offers on this page: an intent, "open " and a place, or ""."""
    here = STOVE.get(page)
    for key, meaning in table.get(tuple(plain(text)), {}).items():
        act = meaning.removeprefix("open ")
        if (key in here if here is not None else key != "yesno") and (act not in ACTS or works(act, page)):
            return meaning
    return ""


def known(place: str) -> str:
    """The key of a place that the voice model named, or ""."""
    place = re.sub(r"\s", "", place.lower())
    return place if place in PLACES or place in ("back", "down", "up", *ACTS) else ""


# The key of the name on the screen, for the places that have one
LABELS = {**{f"inventory:{k}": f"cat{k}" for k in SHELVES}, **{f"group:{k}": f"kit{k}" for k in KITCHENS}, **{p: p for p in ("inventory", "search", "saved", "profile", "home")},
          "inventory:first": "invfirst", "group:breakfast": "breakfast", "group:curries": "curries", "group:rice": "rice", "group:alldishes": "alldishes",
          "group:under15": "under15", "group:yourrecipes": "yourrecipes"}


def labels(texts: dict[str, str]) -> dict[str, str]:
    """The names of the places, for find(). texts: the screen texts, by key, in the cook's language."""
    return {place: texts[k] for place, k in LABELS.items() if texts.get(k)}
