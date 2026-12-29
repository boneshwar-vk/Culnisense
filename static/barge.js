// What the cook's words mean, as far as no language model is needed for it. Used by the phone (app.js, added.js) and AR (xr/xr.js).
// Somebody spoke while the app was talking: does it go on, or stop? audio.js has already made the sound quiet.
//   Barge.verdict(text, { intent, open, saying, quick }) → 'keep'  only listening words ("okay", "hmm", "சரி", "हाँ ठीक है") or noise: go on from the same place
//                                                   'echo'  the app heard itself: go on too
//                                                   'stop'  everything else: stop talking and act on it
// text, intent: from /api/listen. open: a yes/no question waits for its answer (Chef.state().open). saying: the words the app was speaking.
// quick: the server knew the whole sentence as a command ("next").
//   Barge.yes(text) → it says yes and nothing else, whatever the model made of it
//   Barge.named(text, items, loose) → which of the items [{ id, name }] it names. loose: "the powder" is enough. .unsure: "chilli", and there are two
//   Barge.answer(text, name) → 'yes', 'no' or '' to "Remove? Say yes or no." Only a clear yes is one
//   Barge.tongue()(now, out, cooking) → the language the app goes on in. At the stove one sentence in another language gets its answer in it, and no more
//   Barge.no(text, { intent, items, last, open }) → it denies: "no", "this is not sugar". last: the id the app named last
//   Barge.put(text) → something has gone into the pan: "I put the salt in", "नमक डाल दिया". Not for a question, a "not" or a plan
//   Barge.not(text) → there is a "not" in it. Barge.asks(text) → a question
var Barge = (() => {
  // How a word is compared: without marks, and long and short sounds alike: "okaaay", "Okay!" and "okay" are one, "हाँ" and "हां" too.
  const clean = s => s.normalize('NFD').replace(/[\u0300-\u036f\u093c\u09bc\u0a3c\u0b3c\u200b-\u200d\ufeff]/g, '').normalize('NFC').replace(/[\u0901\u0a01\u0a70]/g, m => m === '\u0901' ? '\u0902' : '\u0a02');
  const plain = s => clean(String(s || '').toLowerCase()).replace(/['’`]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  const short = w => w.replace(/(\P{N}{1,2}?)\1+/gu, '$1'), words = s => plain(s).split(' ').filter(Boolean).map(short);
  const list = s => s.split(/\s*[|\n]\s*/).map(words).filter(w => w.length).map(w => w.join(' '));
  // Only sounds: they never answer a question.
  const HUMS = new Set(list('hmm|hm|mm|mhm|mmhmm|hmmm|umm|um|uh|ah|aah|oh|ooh|oho|aha|er|ohh|ஹ்ம்|ம்|ம்ம்|உம்|ஹும்|ம்ஹும்|ஓ|ஓஹோ|हं|हम्म|हम|हूँ|हूं|म्म|ओह|ओ|ओहो|ಹ್ಮ್|ಹಂ|ಹುಂ|ಹೂಂ|ಹ್ಞೂಂ|ಮ್|ಓ|ಓಹೋ|ఊ|హ్మ్|హు|మ్|ఓ|ఓహో|ഹ്മ്|ഉം|ഊം|മ്|ഓ|ഓഹോ|হুম|হুঁ|হুম্ম|ওহ|ও|હમ્મ|હં|હમ|ઓહ|ઓ|ਹਮ|ਹੰ|ਹਮਮ|ਓਹ|ਓ|ହୁଁ|ହମ୍|ଓ|ଓହୋ'));
  // They follow the talk or agree. In their own script and in Latin letters, because the speech recognition writes both.
  const NODS = new Set(list(`
    ok|okay|oke|okey|okie|k|sure|for sure|right|alright|all right|fine|got it|i got it|i see|yes|yeah|yep|yup|ya|yah|cool|good|great|nice|super|perfect|wow|of course|certainly|absolutely|exactly|correct|understood|i understand|uh huh|makes sense|very good|sounds good|go on|go ahead|carry on|noted|thanks|thank you|okay thanks
    हाँ|हां|हा|हाँजी|हांजी|जी|जी हाँ|अच्छा|अच्छा जी|ठीक|ठीक है|ठीक हैं|ठीके|सही|सही है|सही बात|बढ़िया|बिल्कुल|बिलकुल|समझ गया|समझ गई|समझ गयी|समझ गए|समझ आ गया|समझ में आ गया|समझा|समझी|पता है|ओके|ओक|ओकेय|यस|या|येस|श्योर|राइट|फाइन|ऑल राइट|गॉट इट|कूल|गुड|सुपर|चलो ठीक है|धन्यवाद|शुक्रिया|थैंक यू|थैंक्स
    haan|han|haa|haanji|ji|accha|acha|achha|acchha|theek|theek hai|thik|thik hai|teek hai|tik hai|theek he|sahi|sahi hai|badhiya|bilkul|samajh gaya|samajh gayi|samajh gai|samajh gaye|samajh aa gaya|samjha|samjhi|pata hai|chalo theek hai|dhanyavaad|shukriya
    சரி|சரிங்க|சரிங்கம்மா|சரிடா|சரிப்பா|சரிம்மா|சரி சரி|ஆமா|ஆமாம்|ஆமாங்க|ஆம்|ஆங்|ஆ|ஆன்|புரிஞ்சுது|புரிஞ்சிடுச்சு|புரிந்தது|புரியுது|புரிகிறது|புரிஞ்சுக்கிட்டேன்|தெரியும்|தெரிஞ்சுது|ஓகே|ஓக்கே|ஓகேங்க|ஓ கே|நல்லது|நல்லா இருக்கு|சூப்பர்|ஷ்யூர்|ரைட்|ரைட்டு|எஸ்|யெஸ்|யா|ஃபைன்|குட்|ஆல் ரைட்|நன்றி|தேங்க்ஸ்|தேங்க் யூ
    sari|seri|sarri|saringa|saringa|seringa|aama|aamaa|ama|aamam|amam|aam|aamanga|aan|purinjidhu|purinjudhu|purinjuthu|purinjidhuchu|purinjiduchu|purinjuduchu|purinjuchu|purinjithu|purinjichu|purindhadhu|puriyudhu|puriyuthu|puriyudu|therinjudhu|theriyum|nalladhu|nandri|rightu
    ಸರಿ|ಸರಿ ಸರಿ|ಸರಿ ಇದೆ|ಸರಿಯಾಗಿದೆ|ಸರಿ ಆಯ್ತು|ಹೌದು|ಹೌದೌದು|ಹೌದಾ|ಹೂ|ಹಾ|ಹಾಂ|ಹಾ ಸರಿ|ಆಯ್ತು|ಆಯಿತು|ಗೊತ್ತಾಯ್ತು|ಗೊತ್ತಾಯಿತು|ಗೊತ್ತು|ಅರ್ಥ ಆಯ್ತು|ಅರ್ಥ ಆಯಿತು|ಅರ್ಥವಾಯಿತು|ಅರ್ಥವಾಯ್ತು|ಅರ್ಥ ಆಗಿದೆ|ಅರ್ಥಆಯ್ತು|ಓಕೆ|ಓಕೇ|ಒಕೆ|ಓ ಕೆ|ಒಳ್ಳೆದು|ಒಳ್ಳೆಯದು|ಚೆನ್ನಾಗಿದೆ|ಸೂಪರ್|ಶ್ಯೂರ್|ರೈಟ್|ಯೆಸ್|ಎಸ್|ಯಾ|ಫೈನ್|ಗುಡ್|ಧನ್ಯವಾದ|ಧನ್ಯವಾದಗಳು|ಥ್ಯಾಂಕ್ಸ್|ಥ್ಯಾಂಕ್ ಯು
    houdu|haudu|howdu|hawdu|hoodu|hoo|sari ide|sariyagide|aytu|ayitu|aythu|aitu|aaytu|sari aytu|gottaytu|gottayitu|gothaytu|gottaythu|gottu|artha aytu|artha ayitu|arthavayitu|arthavaytu|artha aythu|olledu|olleyadu|chennagide|dhanyavada
    సరే|సరేనండి|సరే అండి|సరేనమ్మా|అవును|అవునండి|అలాగే|అలాగేనండి|ఆ|ఆఁ|హా|ఓకే|ఓకె|అర్థమైంది|అర్థం అయింది|అర్థమయింది|అర్ధమైంది|తెలిసింది|తెలుసు|బాగుంది|మంచిది|సూపర్|రైట్|యెస్|ఎస్|ష్యూర్|ధన్యవాదాలు|థాంక్స్|థాంక్యూ
    sare|sarey|sarenandi|sare andi|avunu|avunandi|alage|alaage|alagey|artham ayindi|arthamaindi|arthamayindi|ardhamaindi|ardham ayindi|telisindi|bagundi|manchidi
    ശരി|ശെരി|ശരി ശരി|ശരിയാണ്|അതെ|അതേ|ആ|ആണ്|ആം|ഓക്കെ|ഓകെ|ഓക്കേ|ഓകേ|മനസ്സിലായി|മനസിലായി|അറിയാം|കൊള്ളാം|നല്ലത്|സൂപ്പർ|റൈറ്റ്|യെസ്|ഷുവർ|നന്ദി|താങ്ക്സ്
    shari|sheri|seri|athe|adhe|manasilayi|manassilayi|manasilaayi|kollam
    हो|होय|हो का|बरं|बर|बरोबर|बरोबर आहे|ठीक आहे|ठिक आहे|ठीक आहे ठीक आहे|समजलं|समजले|कळलं|कळले|छान|चालेल|हो चालेल|मस्त
    ho|hoy|bara|barobar|barobar aahe|thik aahe|thik ahe|theek aahe|theek ahe|samajla|samajle|samjla|kalla|kalala|chhan|chan|chalel|mast
    হ্যাঁ|হ্যা|হাঁ|আচ্ছা|ঠিক|ঠিক আছে|ঠিকাছে|বুঝেছি|বুঝলাম|বুঝতে পেরেছি|বেশ|ভালো|ওকে|হ্যাঁ ঠিক আছে|দারুণ|ইয়েস|শিওর|রাইট|ধন্যবাদ|থ্যাংক ইউ
    hyan|hya|hyaan|haan thik ache|accha|thik ache|thik achhe|thik aache|bujhechi|bujhlam|bujhechhi|besh|bhalo
    હા|હાં|હાજી|હા જી|સારું|સારૂ|સારુ|બરાબર|બરાબર છે|ઠીક|ઠીક છે|સમજી ગયો|સમજી ગઈ|સમજાઈ ગયું|સમજાયું|સમજ્યો|અચ્છા|ઓકે|ચાલશે|સરસ|યસ|સ્યોર|રાઇટ|આભાર|થેંક્યુ
    haa ji|saru|saaru|barabar|barabar che|barabar chhe|thik che|thik chhe|theek chhe|samji gayo|samji gayi|samjai gayu|samjayu|chalse|saras
    ਹਾਂ|ਹਾਂ ਜੀ|ਹਾਂਜੀ|ਜੀ|ਜੀ ਹਾਂ|ਅੱਛਾ|ਅਛਾ|ਠੀਕ|ਠੀਕ ਹੈ|ਠੀਕ ਆ|ਸਹੀ|ਸਹੀ ਹੈ|ਸਮਝ ਗਿਆ|ਸਮਝ ਗਈ|ਸਮਝ ਆ ਗਈ|ਸਮਝ ਆ ਗਿਆ|ਚੰਗਾ|ਚੰਗਾ ਜੀ|ਵਧੀਆ|ਓਕੇ|ਯੈੱਸ|ਧੰਨਵਾਦ|ਸ਼ੁਕਰੀਆ
    theek aa|thik aa|samajh gya|samajh gyi|samajh aa gayi|changa|changa ji|vadhiya|wadhiya
    ହଁ|ହଁ ହଁ|ହ|ହଉ|ହେଉ|ଠିକ୍|ଠିକ|ଠିକ୍ ଅଛି|ଠିକ ଅଛି|ଆଚ୍ଛା|ବୁଝିଲି|ବୁଝିଗଲି|ବୁଝି ଗଲି|ବୁଝିପାରିଲି|ଭଲ|ଓକେ|ଧନ୍ୟବାଦ
    han|hau|heu|thik achhi|thik achi|thik acchi|bujhili|bujhigali|bhala
  `));
  // Said along with them. Alone they mean nothing.
  const WITH = new Set(list('then|so|and|well|chef|sir|madam|maam|bhai|bhaiya|didi|dude|bro|da|pa|ma|di|ba|akka|anna|amma|na|yaar|ya|தான்|டா|டி|பா|மா|ப்பா|ம்மா|அக்கா|அண்ணா|அம்மா|ங்க|सर|मैडम|भाई|भैया|दीदी|यार|ना|जी|तो|फिर|ಸರ್|ಮೇಡಂ|ಅಕ್ಕ|ಅಣ್ಣ|ಅಮ್ಮ|ರೀ|ಮಾ|ಅಪ್ಪ|అండి|సార్|మేడం|అమ్మా|అన్నా|అక్కా|ചേച്ചി|ചേട്ടാ|സർ|দাদা|দিদি|স্যার|તો|ભાઈ|સર|ਜੀ|ਭਾਜੀ|ਸਰ|ଭାଇ|ଆଜ୍ଞା'));
  // Stop, or danger: these win even when the model took the sentence for noise. With a star the start of the word is enough, because many languages add endings.
  const HALT = `stop*|wait|pause|enough|quiet|silence|shut up|hold on|hang on|one minute|one second|burn*|fire|smoke|smoking|spilling|overflow*|boiling over|help|careful|danger
    रुक*|रोक*|बस|ठहर*|चुप|थांब*|बंद करो|बंद करा|मत बोलो|जल रहा|जल रही|जल गया|जल गई|आग|धुआ*|उबल रहा|उफन*|बचाओ|करपत*|करपल*|जळत*|जळल*|उतू|स्टॉप|वेट|ruk*|roko|rok do|bas|thehr*|chup|thamb*|jal raha|jal rahi|jal gaya|jal gayi|aag|dhuan|dhua|ubal raha|bachao
    நிறுத்*|நிப்பாட்*|நில்லு|நில்|நில்லுங்க|போதும்*|பொறு|பொறுங்க*|இரு|இருங்க|வேண்டாம்|கருகு*|கருகி*|தீஞ்சு*|தீ|புகை*|பொங்கு*|பொங்கி*|காப்பாத்து*|ஸ்டாப்|வெயிட்|niruth*|nirut*|nippat*|nillu|nillunga|podhum|pothum|podum|poru|porunga|irunga|vendam|venam|karugu*|theenj*|pugai|pogai|pongudhu|ponguthu|pongudu
    ನಿಲ್ಲಿ*|ನಿಲ್ಲು|ನಿಲ್ಸು|ನಿಲ್ಸಿ|ಸಾಕು|ತಾಳು|ತಾಳಿ|ತಡಿ|ತಡೀರಿ|ಇರು|ಇರಿ|ಬೇಡ|ಸುಮ್ಮನಿರು|ಹೊತ್ತಿ*|ಸುಡುತ್*|ಸುಟ್ಟು*|ಸೀದು*|ಸೀಯು*|ಬೆಂಕಿ|ಹೊಗೆ|ಉಕ್ಕು*|ಉಕ್ಕಿ*|ಕಾಪಾಡಿ|ಸ್ಟಾಪ್|ವೇಟ್|nilli*|nillu|nilsu|nilsi|saaku|taalu|thaalu|taali|thaali|thadi|beda|hottide|hothide|suttu*|sudutt*|benki|hoge|ukkutt*|ukkutide|ukki*
    ఆపు|ఆపండి|ఆగు|ఆగండి|చాలు|వద్దు|మాడిపో*|మాడుతోంది|మంట|పొగ|పొంగు*|పొంగి*|కాపాడండి|aapu|aapandi|aagu|aagandi|chalu|vaddu|madipo*|ponguth*
    നിർത്ത*|നിറുത്ത*|നിൽക്കൂ|നിൽക്ക്|മതി|വേണ്ട|കരിയുന്ന*|കരിഞ്ഞ*|തീ|പുക|തിളച്ച*|രക്ഷിക്ക*|nirth*|mathi|venda|kariyunn*|karinj*|puka
    থামো|থামুন|থামাও|থামান|দাঁড়াও|দাঁড়ান|চুপ|পুড়ে*|আগুন|ধোঁয়া|উথলে|বাঁচাও|thamo|thamun|darao|daran|agun|dhoa
    રોકો|રોકી|થોભો|ઊભા|બસ|બળી*|બળે*|આગ|ધુમાડો|ઉભરા*|બચાવો|thobho|bali jay|dhumado
    ਰੁਕ*|ਰੋਕ*|ਬਸ|ਬੱਸ|ਠਹਿਰ*|ਚੁੱਪ|ਸੜ*|ਅੱਗ|ਧੂੰਆਂ|ਬਚਾਓ
    ଅଟକ*|ରୁହ|ରୁହନ୍ତୁ|ବନ୍ଦ|ଥାଉ|ପୋଡ଼ି*|ନିଆଁ|ଧୂଆଁ|ଉତୁରି*|ବଞ୍ଚାଅ|ruha`.split(/\s*[|\n]\s*/).map(h => ({ parts: words(h), start: h.endsWith('*') }));
  const halts = said => HALT.some(h => said.some((_, i) => h.parts.every((x, j) => said[i + j] === x || (h.start && j === h.parts.length - 1 && (said[i + j] || '').startsWith(x)))));

  // Does the sentence consist of these and nothing else? One of them has to be there.
  function only(said, ...sets) {
    let hits = 0;
    for (let i = 0; i < said.length;) {
      const n = [4, 3, 2, 1].find(n => i + n <= said.length && sets.some(s => s.has(said.slice(i, i + n).join(' '))));
      if (n) { hits++; i += n; } else if (WITH.has(said[i])) i++; else return false;
    }
    return hits > 0;
  }

  // The app's own words, coming back through the microphone: the same words in the same order. Numbers are left out: "2 tbsp" is said "two tablespoons" and heard "2 spoon".
  const SAME = { tbsp: 'spon', tsp: 'spon', tablespon: 'spon', teaspon: 'spon', min: 'minute', g: 'gram', ml: 'mililitre' }, NUMBER = /^(\p{N}+|one|two|three|four|five|six|seven|eight|nine|ten)$/u;
  const spoken = s => words(s).filter(w => !NUMBER.test(w)).map(w => /^[a-z]{4,}s$/.test(w) ? w.slice(0, -1) : w).map(w => SAME[w] || w);
  // The speech recognition may write Hindi in the letters of Punjabi, or "பேன்" as "pan". All scripts of India have their letters in the same order, so the consonants can be compared.
  const BONES = 'kkkknccccnttttnttttnnppppmyrrlllvsssh', LATIN = /^[a-z]+$/, HARD = { g: 'k', q: 'k', j: 'c', z: 'c', d: 't', b: 'p', f: 'p', w: 'v', x: 'ks' };
  const bones = w => (LATIN.test(w) ? w.replace(/ch/g, 'j').replace(/ck?/g, 'k').replace(/([kgtdpbjs])h/g, '$1').replace(/[aeiou]/g, '').replace(/[gqjzdbfwx]/g, c => HARD[c])
    : [...w].map(c => { const p = c.codePointAt(0); return p < 0x900 || p > 0xd7f ? '' : (p & 0x7f) === 2 ? 'n' : BONES[(p & 0x7f) - 0x15] || ''; }).join('')).replace(/(.)\1+/g, '$1');
  const script = w => w.codePointAt(0) >> 7;                           // 0: Latin letters
  function near(a, b) {
    const x = script(a), y = script(b), bone = x || y ? bones(a) : '';
    if (a === b || (bone.length > (x && y && x !== y ? 0 : 1) && bone === bones(b))) return true;
    const n = Math.max(a.length, b.length); if (n < 4 || Math.abs(a.length - b.length) > n / 4) return false;
    let row = [...Array(b.length + 1).keys()];                         // one letter in four may differ
    for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; }
    return row[b.length] <= n / 4;
  }
  // The most words of a found in b in the same order, within a stretch of b not much longer than a
  function shared(a, b) {
    let best = 0;
    for (let from = 0; from < b.length; from++) {
      let row = Array(a.length + 1).fill(0);
      for (const w of b.slice(from, from + a.length + 2)) { const next = [0]; for (let j = 1; j <= a.length; j++) next[j] = near(a[j - 1], w) ? row[j - 1] + 1 : Math.max(row[j], next[j - 1]); row = next; }
      best = Math.max(best, row[a.length]);
    }
    return best;
  }
  // While a question waits, an answer uses its words: "it is sugar", "step முடிஞ்சுது". The app is only what stands in it word for word, two words or more: "this step done".
  // So the endings have to be the same as well, since many languages ask with the last letter: முடிஞ்சுதா is the question, முடிஞ்சுது the answer.
  const NO = new Set(list('no|nope|not|isnt|wasnt|wrong|illa|illai|ille|nahi|nahin|kaadu|kadu|ledu|alla|नहीं|नही|ना|नाही|नको|गलत|चूक|இல்ல|இல்லை|தப்பு|ಇಲ್ಲ|ಅಲ್ಲ|ತಪ್ಪು|కాదు|లేదు|తప్పు|അല്ല|ഇല്ല|തെറ്റ്|না|নয়|নয়|ভুল|ના|નહીં|નથી|ખોટું|ਨਹੀਂ|ਨਾ|ਗਲਤ|ନା|ନାହିଁ|ନୁହେଁ|ଭୁଲ')), OPENS = new Set(list('is|did|are|क्या|kya|શું|ਕੀ'));
  const asks = (a, b) => near(a, b) && (a === b || a.at(-1) === b.at(-1) || script(a) !== script(b));
  function asked(all, said, mine, intent) {
    if (all.length < 2) return OPENS.has(all[0]) && mine.includes(all[0]);      // one word, such as "sugar", is an answer
    for (let i = 0; i + said.length <= mine.length; i++) {
      const other = said.filter((w, j) => !asks(w, mine[i + j])), slip = said.length > 3 && other.length === 1 && other[0] !== said.at(-1) && !NODS.has(other[0]) && !NO.has(other[0]);      // one word misheard
      if (!other.length || slip) return intent !== 'yes' || i === 0 || OPENS.has(mine[i]);      // "यह चीनी है" also stands in "क्या यह चीनी है?"
    }
    return false;
  }
  function echo(text, saying, open, halt, intent) {
    const said = spoken(text), mine = spoken(saying), n = said.length; if (!mine.length || !n) return false;
    if (open) return asked(words(text), said, mine, intent);
    if (n < 7 && intent === 'question' && /[?？]\s*$/.test(text) && !/[?？]/.test(saying)) return false;      // "medium flame?"
    const got = shared(said, mine);
    if (n < 4 || halt) return got === n && (n > 2 || !halt);            // "stop" is an order even if the app has just said the word
    if (n > 6) return got / n >= 0.8;
    // "Heat the oil on high flame?" while it says medium: one other word makes it the cook's. A misheard one still begins and ends alike: करिए, कीजिए
    return got === n || (got === n - 1 && said.every(w => mine.some(m => near(w, m) || (w[0] === m[0] && w.at(-1) === m.at(-1) && Math.abs(w.length - m.length) < 3))));
  }

  function verdict(text, { intent = '', open = false, saying = '', quick = false } = {}) {
    const said = words(text); if (!said.length) return 'keep';
    const halt = halts(said) || intent === 'stop' || intent === 'wait';
    if (only(said, HUMS)) return 'keep';
    if (only(said, HUMS, NODS)) return open ? 'stop' : 'keep';
    if (!quick && echo(text, saying, open, halt, intent)) return 'echo';      // "next" and nothing else is the cook, who does what "You can say next" told them. The app hears more of itself than the bare word
    if (halt) return 'stop';
    // A yes in words that are not on the lists. "I added the cumin" is sometimes taken for a yes too, so at least half of the words have to be known.
    return (intent === 'ignore' && !(open && said.length < 4)) || (intent === 'yes' && !open && said.filter(w => NODS.has(w) || HUMS.has(w) || WITH.has(w)).length * 2 >= said.length) ? 'keep' : 'stop';      // a short word after a question is hardly noise
  }
  const yes = text => { const said = words(text); return only(said, HUMS, NODS) && !only(said, HUMS); };

  // ---- ingredients ----
  // Alone these name nothing: "it is cooking", "it is red now". LOOKS never do, KINDS only when something is said to go in.
  const LOOKS = new Set(list(`cooking|red|green|black|white|brown|golden|dry|dried|fresh|mixed|mix|whole|hot|cold|warm|soft|ground|chopped|sliced|grated|boiled|puffed|instant|condensed|rock|small|spring|garam|ice
    लाल|हरी|हरा|हरे|हिरवी|हिरवे|हिरव्या|काली|काला|काळी|काळं|सूखी|सूखा|सुकं|सुक्या|ताज़ी|ताजं|गरम|साबुत|खडा|मिश्रित|मिश्र|खाने|वाले|इंस्टेंट|इन्स्टंट|का|की|के|चं|चा|ची|चे
    கருப்பு|சிவப்பு|பச்சை|பச்சைப்|காய்ந்த|கரம்|முழு|சமையல்|கலவை|உலர்|சின்ன|ஃப்ரெஷ்|இன்ஸ்டன்ட்|నల్ల|ఎర్ర|పచ్చి|ఎండు|గరం|వంట|ఫ్రెష్|గ్రీన్|మిక్స్డ్|ఇన్‌స్టంట్|ಕಪ್ಪು|ಕೆಂಪು|ಹಸಿರು|ಹಸಿ|ಒಣ|ಗರಂ|ಅಡುಗೆ|ಮಿಶ್ರ|ಫ್ರೆಶ್|ಇಡೀ|ಇನ್‌ಸ್ಟಂಟ್
    പച്ച|ഗരം|പാചക|ഫ്രഷ്|ഗ്രീൻ|ചെറിയ|മിക്സഡ്|പൊടിക്കാത്ത|ബ്ലാക്ക്|ഇൻസ്റ്റന്റ്|শুকনো|কাঁচা|সবুজ|লাল|কালো|গরম|মিশ্র|গোটা|রান্নার|ছোট|ফ্রেশ|ইনস্ট্যান্ট|સૂકું|સૂકાં|લાલ|લીલાં|લીલી|લીલા|ગરમ|મિશ્ર|આખો|નાની|રસોઈનું|ફ્રેશ|ઇન્સ્ટન્ટ
    ਕਾਲੀ|ਕਾਲਾ|ਹਰਾ|ਹਰੀ|ਹਰੇ|ਹਰੀਆਂ|ਸੁੱਕਾ|ਸੁੱਕੀਆਂ|ਲਾਲ|ਗਰਮ|ਤਾਜ਼ੀ|ਸਾਬਤ|ਮਿਕਸ|ਖਾਣਾ|ਪਕਾਉਣ|ਬੰਦ|ਵਾਲੇ|ਦਾ|ਦੀ|ਦੇ|ਇੰਸਟੈਂਟ|ଶୁଖିଲା|କଞ୍ଚା|ସବୁଜ|ଗରମ|ମିଶ୍ରିତ|ଗୋଟା|ରୋଷେଇ|ଛୋଟ|ଫ୍ରେସ`));
  const KINDS = new Set(list(`powder|leaves|leaf|seeds|seed|masala|dal|paste|flour|sauce|chunks|chutney
    पाउडर|पावडर|पूड|पत्ता|पत्ती|मसाला|मसाले|दाल|डाळ|पेस्ट|पीठ|चटनी|चटणी|सॉस|தூள்|பொடி|மசாலா|பருப்பு|மாவு|விழுது|இலை|சாஸ்|சட்னி|పొడి|మసాలా|పేస్ట్|పిండి|ఆకులు|చెక్క|గింజలు|చట్నీ|సాస్|ಪುಡಿ|ಮಸಾಲಾ|ಮಸಾಲ|ಬೇಳೆ|ಹಿಟ್ಟು|ಎಲೆ|ಸೊಪ್ಪು|ಪೇಸ್ಟ್|ಕಾಳು|ಬೀಜ|ಚಟ್ನಿ|ಸಾಸ್
    പൊടി|മസാല|പരിപ്പ്|പേസ്റ്റ്|പയർ|ചട്ണി|സോസ്|മশলা|মশলা|গুঁড়ো|ডাল|পাতা|বাটা|শাক|চাটনি|সস|પાવડર|મસાલો|મસાલા|દાળ|પેસ્ટ|લોટ|ચટણી|ભૂકી|સોસ|ਪਾਊਡਰ|ਮਸਾਲਾ|ਦਾਲ|ਪੇਸਟ|ਪੱਤਾ|ਪੱਤੀ|ਚਟਣੀ|ਸੌਸ|ଗୁଣ୍ଡ|ମସଲା|ଡାଲି|ପତ୍ର|ପତ୍ତି|ପେଷ୍ଟ|ବଟା|ଶାଗ|ଚଟଣି|ସସ`));
  const MARKS = /\p{M}+$/u, CHILLU = { 'ൽ': 'ല', 'ൻ': 'ന', 'ർ': 'ര', 'ൺ': 'ണ', 'ൾ': 'ള' }, bared = w => w.replace(MARKS, '').replace(/[ൽൻർൺൾ]$/, c => CHILLU[c]), lone = w => LOOKS.has(w) || KINDS.has(w);
  // "Into the oil" is where something goes, not what goes in: எண்ணெயில், ಎಣ್ಣೆಗೆ, నూనెలో, তেলে, तेल में
  const INTO = /(ில்|ிலே|ல|க்கு|ಲ್ಲಿ|ಗೆ|ಕ್ಕೆ|లో|లోకి|లోకీ|కి|కు|ിൽ|ിലേക്ക്|ക്ക്|ে|তে|য|માં|ରେ|ात)$/u, IN = new Set(list('में|मे|मध्ये|ਵਿੱਚ|ਵਿਚ|me|mein'));
  const WHERE = /(?<!\b(?:put|poured|pour|added|adding|add|tipped|dropped|threw|stirred|mixed) )\b(?:in|into|onto|on|to|from) (?:(?:the|my|this|that|some|hot|same) )*\p{L}+(?: (?!and\b|the\b|then\b|now\b|with\b|some\b|also\b)\p{L}+)?/gu;
  // 2: the word itself. 1: with an ending, of the plural in English, of the case in Indian languages. Nothing else may differ: "popping" is no poppy, "watery" no water.
  function fits(said, name) {
    if (said === name) return said.length > 2 || script(said) ? 2 : 0;
    const x = script(said), y = script(name), one = (a, b) => a === b + 's' || a === b + 'es' || (/y$/.test(b) && a === b.slice(0, -1) + 'ies');
    if (!x && !y) return name.length > 2 && said.length > 2 && (one(said, name) || one(name, said)) ? 1 : 0;
    if (x !== y) { const b = bones(said); return b.length > 2 && b === bones(name) ? 1 : 0; }      // "namak" for नमक
    const stem = bared(name); return stem.length > 1 && said.startsWith(stem) && said.length - stem.length <= (y === 0x1a ? 9 : y > 0x16 ? 5 : 2) && !INTO.test(said) ? 1 : 0;      // Tamil, Telugu, Kannada and Malayalam glue more on
  }
  function named(text, items, loose = false) {
    const all = words(loose ? plain(text).replace(WHERE, ' ') : text), said = all.filter((w, i) => !IN.has(w) && !IN.has(all[i + 1]));
    const own = i => [words(i.name), ...(lone(short(plain(i.id))) ? [] : [words(i.id)])];
    const best = said.map(w => Math.max(0, ...items.flatMap(i => own(i).flat().map(n => fits(w, n)))));
    let found = items.map(item => {                                    // of two names for one thing the better one
      return own(item).map(name => {
        const at = said.map((w, k) => best[k] && name.some(n => fits(w, n) === best[k]) ? k : -1).filter(k => k >= 0), hit = name.filter(n => said.some((w, k) => best[k] && fits(w, n) === best[k])), strong = at.filter(k => !lone(said[k]) && !name.every(lone));
        const ok = strong.length || (name.every(lone) && hit.length > 1) || (loose && at.some(k => KINDS.has(said[k])));
        return { item, all: at, own: strong.length > 0, at: strong.length ? strong : at, n: hit.length + (hit.length === name.length ? 0.5 : 0), ok };
      }).sort((a, b) => b.ok - a.ok || b.n - a.n)[0];
    }).filter(f => f.ok);
    found = found.filter(f => f.own || !found.some(g => g !== f && (g.own || g.n > f.n) && f.at.every(k => g.all.includes(k))));      // the "leaves" of the tea are no curry leaves
    const rivals = f => found.filter(g => g !== f && g.at.some(k => f.at.includes(k)));
    found = found.filter(f => !f.at.every(k => rivals(f).some(g => g.at.includes(k) && g.n > f.n)));      // "red chilli powder" is not the green chillies, and "salt" not the black salt
    return Object.assign(found.map(f => f.item), { unsure: found.some(f => rivals(f).length > 0) });
  }

  const ASKING = new RegExp(clean(`[?？؟]|^(is|are|am|did|was|were|will|would|may|(have|has) (i|you|we))\\b|\\b(how|what|when|why|which|where|should|shall|can|could|do i|does)\\b|कितन|कब|क्या|कैसे|कौन|क्यों|किती|कधी|काय|कसं|कसे|எவ்வளவு|எத்தனை|எப்ப|என்ன|ஏன்|ఎంత|ఎన్ని|ఎప్పు|ఎలా|ఏమి|ఏంటి|ఎందుకు|ಎಷ್ಟು|ಯಾವಾಗ|ಹೇಗೆ|ಏನು|ಯಾಕೆ|എത്ര|എപ്പോ|എങ്ങനെ|എന്ത്|কত|কখন|কীভাবে|কেন|কী |કેટલ|ક્યારે|કેવી રીતે|શું|કેમ|ਕਿੰਨ|ਕਦੋਂ|ਕਿਵੇਂ|ਕੀ |ਕਿਉਂ|କେତେ|କେବେ|କେମିତି|କ’ଣ|କାହିଁକି| (का|कि|কি|নাকি|କି|ਕੀ)[ .।]*$`), 'i');
  const question = text => ASKING.test(clean(String(text || '')));

  // What has been done, never what will be: every form is written out as far as it tells "I put" from "shall I put" and "put it"
  const DONE = new RegExp(clean(`(^| )(?:add|added|adding|put|poured|dropped in|threw|tipped|(?:is|are|its|goes|went|gone) (?:already |now |all )*in|(?:add|ऐड|एड|मिक्स) कर (?:दिया|दी|दिए|लिया)
    (?:डाल|मिला) (?:चुक[ाी]|दिया|दिये|दिए|दी|लिया|ली|रह[ाी])|डाल[ाीे]|मिलाय[ाी]|मिलाई|डल गय[ाी]|डल गई|(?:daal|dal|mila) (?:diya|di|diye|liya|chuka|chuki|raha|rahi)|daala|dala|daali|milaya
    टाकल(?:ं|े|ी|ा|य|ंय|ेत)|घातल(?:ं|े|ी|ा|ंय)|ओतल(?:ं|े|ी|ा|ंय)|मिसळल(?:ं|े|ी|ा)|टाकून (?:झालं|दिलं)|टाकत आहे|टाकतो?य|टाकतेय|takla|takle|takli|ghatla
    போட்(?:டேன்|டுட்டேன்|டிட்டேன்|டாச்சு|டுவிட்டேன்|டாயிற்று|டோம்|டுட்டோம்)|சேர்த்(?:தேன்|துட்டேன்|திட்டேன்|தாச்சு|துவிட்டேன்|தோம்)|(?:ஊத்தி|ஊற்றி|கொட்டி)(?:னேன்|ட்டேன்|விட்டேன்|யாச்சு|யாயிற்று)|ஊத்தியாச்சு|கலந்(?:தேன்|துட்டேன்|தாச்சு|துவிட்டேன்)|po(?:t|tt)(?:en|uten|utten|achu|itten)|serth(?:en|uten|utten|achu)|ooth?thi?(?:nen|ten|tten|yachu)
    ಹಾಕಿ(?:ದೆ|ದೀನಿ|ದ್ದೀನಿ|ದ್ದೇನೆ|ದ್ದೆ|ಬಿಟ್ಟೆ|ಬಿಟ್ಟಿದ್ದೀನಿ|ಬಿಟ್ಟಿದ್ದೇನೆ|ದೆವು|ಯಾಯಿತು|ಯಾಯ್ತು)|ಹಾಕಾಯ್ತು|ಹಾಕಿ (?:ಆಯ್ತು|ಆಯಿತು)|ಹಾಕ್ದೆ|ಹಾಕ್ತಿದ್ದೀನಿ|ಸೇರಿಸಿ(?:ದೆ|ದೀನಿ|ದ್ದೀನಿ|ದ್ದೇನೆ|ದ್ದೆ|ಬಿಟ್ಟೆ)|ಸೇರಿಸಾಯ್ತು|ಸುರಿ(?:ದೆ|ದಿದ್ದೀನಿ|ದಿದ್ದೇನೆ)|ha+k(?:ide|idini|iddini|iddene|idde|aytu|i aytu|de)|serside|serisid(?:e|dini)
    (?:వే[శస]|వేసే[శస]|పో[శస]|పోసే[శస]|కలిపే[శస])(?:ాను|ా|ాం)|(?:కలిపా|చేర్చా|వేస్తున్నా)(?:ను|ం)?|ves(?:h)?a+nu|vesa|posa+nu|kalipa+nu
    দিয়েছি|দিলাম|দিচ্ছি|দিয়ে দিয়েছি|ঢেলেছি|ঢাললাম|ঢেলে দিলাম|মিশিয়েছি|মেশালাম|diyechi|dilam|dhelechi
    ના(?:ં)?ખ્ય(?:ું|ા|ો|ાં)|ના(?:ં)?ખી(?: (?:દીધ(?:ું|ી|ો|ા|ાં)|છે))?|ઉમેર(?:્યું|્યા|્યો|ી|ી દીધું)|રેડ્ય(?:ું|ા|ો)|નાખું છું|nakhyu|nakhya|nakhi didhu|umeryu
    ਪਾ (?:ਦਿੱਤ[ਾੀੇ]|ਲਿਆ|ਰਿਹਾ|ਰਹੀ|ਚੁੱਕ[ਾੀ])|ਪਾਇਆ|ਪਾਈ|ਪਾਏ|ਮਿਲਾ ਦਿੱਤ[ਾੀੇ]|pa ditt?a|pa ditt?i|paaya
    ପକାଇ(?:ଲି|ଦେଲି|ଛି|ଦେଇଛି| ଦେଲି| ଦେଇଛି)|ଦେଲି|ଦେଇଛି|ଢାଳି(?:ଲି|ଛି|ଦେଲି)|ମିଶାଇ(?:ଲି|ଛି|ଦେଲି)|pakaili|pakeili|dhalili)(?= |$)
    (?:ഇട്ടു|ിട്ടു|ഇട്ടിട്ടുണ്ട്|ിട്ടിട്ടുണ്ട്|േർത്തു|േർത്തിട്ടുണ്ട്|ഴിച്ചു|ഴിച്ചിട്ടുണ്ട്)(?= |$)|(^| )(?:ഇടുന്നു|ചേർക്കുന്നു|ittu|cherthu|ozhichu)(?= |$)`.replace(/\s*\n\s*/g, '|')), 'u');
  const PLAN = new Set(plain(`never|dont|didnt|havent|hasnt|cant|wont|ill|will|before|after|without|too|more|less|gonna|let|lets|if|until|else|kam|zyada|jyada|jaasti
    ज्यादा|कम|अगर|जास्त|कमी|जर|அதிகமா|அதிகம்|ஜாஸ்தி|கம்மி|ఎక్కువ|తక్కువ|ಜಾಸ್ತಿ|ಹೆಚ್ಚು|ಕಡಿಮೆ|കൂടുതൽ|കൂടി|കുറവ്|বেশি|কম|যদি|વધારે|વધુ|ઓછું|ਜ਼ਿਆਦਾ|ਘੱਟ|ଅଧିକ|ବେଶି|କମ`).split(' ')), TAG = new Set(list('ना'));      // "डाल दिया ना" is no "no"
  const UNDONE = new RegExp(clean(`(போட|சேர்க்க|ஊத்த|ஊற்ற|முடிய|ஆக)(ல|லை|லே|வில்லை)|ಿಲ್ಲ|లేదు|ില്ല|(দিই|দেই|ঢালি|হয়)নি|(ପକାଇ|ଦେଇ|ହୋଇ)ନି|ନାହିଁ`).replace(/^(.*)$/s, '(?:$1)$'), 'u');      // many languages have the "not" in the verb
  const not = text => words(text).some(w => NO.has(w) && !TAG.has(w)) || /\b(never|\p{L}+n['’]t)\b/iu.test(text) || plain(text).split(' ').some(w => UNDONE.test(w));
  const put = text => { const said = plain(text); return DONE.test(said) && !question(text) && !not(text) && !/\bto (add|put)\b/.test(said) && !said.split(' ').some(w => PLAN.has(w)); };

  // A denial is "no" alone, or with nothing but the name: "sugar illa", "it is not sugar", "यह चीनी नहीं है". More words need an "it is something else": "not enough water" takes nothing back.
  const FILL = new Set(list(`it|its|is|this|that|thats|the|a|an|was|please|i mean|actually|sorry|yeh|ye|hai|idhu|adhu|idu|adu|idi|adi|ithu|यह|ये|वह|वो|है|हैं|हे|हा|ही|ते|आहे|இது|அது|தான்|ఇది|అది|ಇದು|ಅದು|ഇത്|അത്|ആണ്|এটা|এটি|ওটা|છે|તે|એ|આ|ਇਹ|ਉਹ|ਹੈ|ଏହା|ଏଇଟା|ଏଟା|ସେଟା|ଅଟେ`));
  function no(text, { intent = '', items = [], last = '', open = '' } = {}) {
    const said = words(text), at = said.findIndex(w => NO.has(w)), quiet = w => FILL.has(w) || HUMS.has(w) || NODS.has(w) || WITH.has(w);
    if (intent === 'yes' || !said.length || /^no (problem|worries|worry|doubt|idea|hurry|thank)/.test(plain(text))) return false;
    if (at < 0) return intent === 'no' || (['done?', 'missing'].includes(open) && not(text) && said.length < 6);
    const hits = named(text, items), first = said.slice(0, at).every(quiet), names = items.flatMap(i => [...words(i.name), ...words(i.id)]);
    if (!said.some(w => !NO.has(w) && !quiet(w) && !names.some(n => fits(w, n) || w === n))) return intent === 'no' || first || hits.length > 0;
    if (question(text) && intent !== 'no') return false;
    if (['done?', 'notyet', 'missing'].includes(open)) return intent === 'no' || first || said.length < 6;      // about the step: "not golden yet"
    if (/^(no|not) (more|enough|need|longer|much|so|too|sure)\b/.test(plain(text))) return false;
    return (first && (hits.some(i => i.id !== last) || (said[at] !== short('not') && !!(open || intent !== 'question')))) || (intent === 'no' && !!open);
  }
  // The answer to "Remove? Say yes or no.": 'yes', 'no' or ''. A no anywhere wins, and a yes may be followed only by the order itself.
  const LEAVE = new RegExp('வேண்டா|வேணா|వద్దు|వద్ద|ಬೇಡ|വേണ്ട|रहने द|राहू द|मत |নাক|থাক|રહેવા|ਰਹਿਣ|ਰਹਿਨ|ଥାଉ|\\b(cancel|leave it|keep it|wait|stop|vendam|venam|vaddu|beda|venda|mat|nako)\\b', 'i');
  const answer = (text, name = '') => {
    if (not(text) || no(text) || LEAVE.test(text)) return 'no';
    const order = new Set([...plain(name).split(' '), ...'please it do remove delete that now'.split(' ')]), said = plain(text).split(' ').filter((w, i) => !i || !order.has(w)).join(' ');
    return yes(said) ? 'yes' : '';
  };
  // Many cook in English and ask one thing in Tamil. Then the steps stay in English. Three such sentences in a row are a change of language, and
  // so is the first one of somebody who was not heard yet in the language of the page.
  const tongue = () => { let home = '', other = '', times = 0; return (now, out, cooking) => {
    if (!out.detected || !out.lang) return now;
    if (out.lang === now) { home = now; times = 0; return now; }
    times = out.lang === other ? times + 1 : 1; other = out.lang;
    if (cooking && home === now && times < 3) return now;
    home = out.lang; times = 0; return out.lang; }; };
  return { verdict, yes, no, not, tongue, answer, put, asks: question, named };
})();
if (typeof module !== 'undefined') module.exports = Barge;
