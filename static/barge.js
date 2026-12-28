// Somebody spoke while the app was talking: does it go on, or stop? Used by the phone (app.js) and AR (xr/xr.js). audio.js has already made the sound quiet.
//   Barge.verdict(text, { intent, open, saying }) → 'keep'  only listening words ("okay", "hmm", "சரி", "हाँ ठीक है") or noise: go on from the same place
//                                                   'echo'  the app heard itself: go on too
//                                                   'stop'  everything else: stop talking and act on it
// text, intent: from /api/listen. open: a yes/no question waits for its answer (Chef.state().open). saying: the words the app was speaking.
//   Barge.yes(text) → it says yes and nothing else, whatever the model made of it
var Barge = (() => {
  // How a word is compared: without marks, and long and short sounds alike: "okaaay", "Okay!" and "okay" are one, "हाँ" and "हां" too.
  const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u093c\u09bc\u0a3c\u0b3c\u200b-\u200d\ufeff]/g, '').normalize('NFC')
    .replace(/[\u0901\u0a01\u0a70]/g, m => m === '\u0901' ? '\u0902' : '\u0a02').replace(/['’`]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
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
  const SAME = { tbsp: 'tablespoon', tsp: 'teaspoon', min: 'minute', g: 'gram', ml: 'mililitre' }, NUMBER = /^(\p{N}+|one|two|three|four|five|six|seven|eight|nine|ten)$/u;
  const spoken = s => words(s).filter(w => !NUMBER.test(w)).map(w => SAME[w] || (/^[a-z]{4,}s$/.test(w) ? w.slice(0, -1) : w));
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
  const NO = new Set(list('no|nope|not yet|नहीं|नही|नाही|nahi|இல்ல|இல்லை|illa|ಇಲ್ಲ|కాదు|లేదు|ഇല്ല|അല്ല|না|ના|ਨਹੀਂ|ନା|ନାହିଁ')), OPENS = new Set(list('is|did|are|क्या|kya|શું|ਕੀ'));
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
    const got = shared(said, mine);
    if (n < 4 || halt) return got === n && (n > 2 || !halt);            // "stop" is an order even if the app has just said the word
    return got / n >= 0.7;
  }

  function verdict(text, { intent = '', open = false, saying = '' } = {}) {
    const said = words(text); if (!said.length) return 'keep';
    const halt = halts(said) || intent === 'stop' || intent === 'wait';
    if (only(said, HUMS)) return 'keep';
    if (only(said, HUMS, NODS)) return open ? 'stop' : 'keep';
    if (echo(text, saying, open, halt, intent)) return 'echo';
    if (halt) return 'stop';
    // A yes in words that are not on the lists. "I added the cumin" is sometimes taken for a yes too, so at least half of the words have to be known.
    return (intent === 'ignore' && !(open && said.length < 4)) || (intent === 'yes' && !open && said.filter(w => NODS.has(w) || HUMS.has(w) || WITH.has(w)).length * 2 >= said.length) ? 'keep' : 'stop';      // a short word after a question is hardly noise
  }
  const yes = text => { const said = words(text); return only(said, HUMS, NODS) && !only(said, HUMS); };
  return { verdict, yes };
})();
if (typeof module !== 'undefined') module.exports = Barge;
