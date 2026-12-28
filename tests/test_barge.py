"""Speaking while the app speaks: which words let it go on, and what the page does with the sound meanwhile (static/barge.js, static/audio.js)."""
import json, shutil, subprocess, unittest
from app import config

STATIC = config.ROOT / "static"
SAYS = {"en": "Step 2. Add 2 tbsp of oil to the pan and heat it on a medium flame. When the oil shimmers, add the cumin seeds.",
        "hi": "स्टेप 2. पैन में दो चम्मच तेल डालिए और मध्यम आंच पर गरम कीजिए। तेल गरम हो जाए तो जीरा डालिए।",
        "ta": "ஸ்டெப் 2. கடாயில் இரண்டு ஸ்பூன் எண்ணெய் ஊற்றி மிதமான தீயில் சூடாக்குங்கள். எண்ணெய் சூடானதும் சீரகம் சேர்த்து அரை நிமிடம் பொரிய விடுங்கள்.",
        "kn": "ಸ್ಟೆಪ್ 2. ಬಾಣಲೆಗೆ ಎರಡು ಚಮಚ ಎಣ್ಣೆ ಹಾಕಿ ಮಧ್ಯಮ ಉರಿಯಲ್ಲಿ ಬಿಸಿ ಮಾಡಿ."}
# What is said, several with " / " between them
NODS = """okay / Okay. / OK! / okaaay / okay okay / ok ok ok / Sure. / Sure, got it. / right / all right / Alright. / fine / I see. / yes / yeah / yep / cool / okay then / okay thank you / uh-huh
हाँ / हां / हाँ जी / जी / अच्छा / अच्छा, ठीक है। / ठीक है / ठीक है ठीक है / सही है / समझ गया / समझ गई। / haan theek hai / haan ji / achha / accha accha / thik hai / theek hai bhai / okay ठीक है / ओके / samajh gayi
சரி / சரி சரி. / சரிங்க / ஆமா / ஆமாம், புரிஞ்சுது. / ஓகே / ok சரி / sari / sari sari / seri / aama / aam / purinjidhu / sari purinjidhu / sari pa / சரி அக்கா
ಸರಿ / ಸರಿ ಸರಿ / ಹೌದು, ಗೊತ್ತಾಯ್ತು. / ಆಯ್ತು / ಓಕೆ / okay ಸರಿ / sari aytu / houdu / haudu / gottaytu / howdu howdu
సరే / సరే సరే / అవును / అర్థమైంది / sare / avunu / ശരി / അതെ / മനസ്സിലായി / sheri / बरं / हो / ठीक आहे / समजलं / barobar / হ্যাঁ / আচ্ছা / ঠিক আছে / thik ache / હા / સારું / બરાબર / ઠીક છે / saru / ਹਾਂ ਜੀ / ਠੀਕ ਹੈ / ਅੱਛਾ / ହଁ / ଠିକ୍ ଅଛି / ବୁଝିଲି"""
HUMS = "hmm / Hmm. / hmmmm / mm / Mm-hmm. / Hmm hmm. / mhm / ah / oh / हम्म / हूँ / ம்ம் / ஹ்ம்ம் / ಹ್ಮ್ / హ్మ్ / হুম"
ORDERS = """okay but how much salt / Okay, but how much salt? / sure, what next / okay next / no / next / done / I see smoke / right now? / how much / is it okay to add water / yes but wait
हाँ लेकिन नमक कितना / ठीक है, आगे / अच्छा नमक डाल दूँ / haan par kitna / नहीं
sari, adutha step / சரி, அடுத்த step. / சரி உப்பு எவ்வளவு / aama aana evlo / இல்ல
ಸರಿ, ಮುಂದಿನ step ಏನು? / ಸರಿ ಉಪ್ಪು ಎಷ್ಟು / houdu aadre eshtu / ಇಲ್ಲ"""
STOPS = """stop / Stop! / stop stop / stoooop / okay stop / yes, enough / wait / wait wait / burning / It's burning. / fire / there is smoke / help
बस / बस रुक जाओ। / रुको / रुकिए / bas / ruko / ruk jao / haan bas / जल रहा है / धुआँ
போதும் / நிறுத்து. / நிறுத்துங்க / podhum / niruthu / niruthunga / சரி போதும் / கருகுது / பொங்குது
ಸಾಕು / ನಿಲ್ಲಿಸು. / ನಿಲ್ಲಿಸಿ / saaku / nillisu / ಸರಿ ಸಾಕು / ಹೊತ್ತಿಕೊಂಡಿದೆ / ಉಕ್ಕುತ್ತಿದೆ
ఆపండి / చాలు / നിർത്തൂ / മതി / थांबा / থামুন / બસ / રોકો / ਰੁਕੋ / ରୁହ"""
each = lambda text: [t.strip() for t in text.replace("\n", " / ").split("/") if t.strip()]


@unittest.skipUnless(shutil.which("node"), "needs node")
class BargeTests(unittest.TestCase):
    def ask(self, cases):
        code = f"const B = require({json.dumps(str(STATIC / 'barge.js'))}); console.log(JSON.stringify({json.dumps(cases)}.map(([t, o]) => B.verdict(t, o))))"
        return json.loads(subprocess.run(["node", "-"], input=code, capture_output=True, text=True, check=True, timeout=30).stdout)

    def all(self, texts, expected, **options):
        for lang, saying in SAYS.items():
            out = self.ask([[t, {"saying": saying, **options}] for t in texts])
            self.assertEqual([(t, v) for t, v in zip(texts, out) if v != expected], [], f"{options} {lang}")

    def test_listening_words_let_it_go_on(self):
        for intent in ("yes", "next", "question", "ignore"):         # whatever the model made of them
            self.all(each(NODS) + each(HUMS), "keep", intent=intent)

    def test_they_answer_a_question_that_waits(self):
        self.all(each(NODS), "stop", intent="yes", open="done?")
        self.all(each(HUMS), "keep", intent="ignore", open="done?")

    def test_everything_else_stops_it(self):
        self.all(each(ORDERS), "stop", intent="question")
        self.all(each(STOPS), "stop", intent="question")
        self.all(["जीरा डाल दिया।", "சீரகம் போட்டாச்சு.", "I added the cumin"], "stop", intent="yes")
        self.all(["yes yes absolutely fine by me", "हाँ हाँ ठीक है चलेगा"], "keep", intent="yes")

    def test_stop_and_danger_win_even_if_the_model_heard_noise(self):
        self.all(each(STOPS), "stop", intent="ignore")
        self.all(["Stop.", "wait", "burning"], "stop", intent="stop")

    def test_noise_lets_it_go_on(self):
        self.all(["", " ", "...", "Did you see the match yesterday", "बसमती चावल ले आना", "அவர் வீட்டில் இருக்கிறார்"], "keep", intent="ignore")

    def test_it_knows_its_own_words(self):
        heard = {"en": ["tablespoons of oil to", "Pan and heat it on a medium flame. When the oil shimmers, add the cumin seeds.", "medium flame", "two spoons of oil to the pan"],
                 "hi": ["2 ਚਮਚ ਤੇਲ।", "मध्यम आंच पर गरम करिए", "2 चमच तेल डालिए"],          # what Saaras really wrote, Punjabi letters too
                 "ta": ["2 spoon எண்ணெய் ஊற்றி.", "மிதமான தீயில் சூடாக்குங்கள். எண்ணெய் சூடானதும் சீரகம் சேர்த்து 0.5 நிமிடம் பொரிய விடுங்கள்."],
                 "kn": ["2 ಚಮಚ ಎಣ್ಣೆ.", "ಹಾಕಿ ಮಧ್ಯಮ ಉರಿಯಲ್ಲಿ ಬಿಸಿ ಮಾಡಿ."]}
        for lang, texts in heard.items():
            for intent in ("next", "question"):                      # an instruction heard back is easily taken for "next"
                self.assertEqual(self.ask([[t, {"saying": SAYS[lang], "intent": intent}] for t in texts]), ["echo"] * len(texts), lang)
        self.all(["How much salt should I add?", "What is cumin?", "can I use butter instead of the oil", "नमक कितना डालना है?", "உப்பு எவ்வளவு போடணும்?"], "stop", intent="question")

    def test_a_question_that_comes_back_is_not_an_answer(self):
        """The whole question and its last part, for every question of the app. The endings tell a Tamil or Kannada question from its answer."""
        for saying, echoes, answers in ([
            ("Is it sugar?", "Is it sugar? / it sugar / is it", "sugar / yes / yes sugar / It is sugar / yes, it is sugar / no / no, salt / it is salt"),
            ("Did you add the salt?", "Did you add the salt? / add the salt / the salt? / you add the salt / did", "salt / yes / yes I added the salt / I added it / no / not yet"),
            ("3 minutes are over. Is this step done?", "Is this step done? / is this step done / this step done / step done? / minutes are over / 3 minutes are over. Is this step / is the step done / Are over. Is this step done?",
             "yes / done / yes it is done / it is done / yes, this step is done / this step is done / yes this step done / no, not yet / over / Is this step done? Yes."),
            ("Not yet. Look for golden brown onions.", "Not yet. Look for golden / golden brown onions / look for golden brown onion", "yes / done / they are golden / go on / onions"),
            ("It does not look done yet. Go on anyway?", "It does not look done yet / Go on anyway? / done yet. Go on anyway? / on anyway", "yes / go on / yes, go on / next step / no"),
            ("क्या यह चीनी है?", "क्या यह चीनी है? / यह चीनी है? / क्या यह / ਕੀ ਯਹ ਚੀਨੀ ਹੈ?", "चीनी / हाँ / हाँ चीनी है / नहीं / नहीं, नमक है / ठीक है"),
            ("क्या नमक बर्तन में है?", "क्या नमक बर्तन में है? / नमक बर्तन में है? / बर्तन में है", "नमक / हाँ, डाल दिया / डाल दिया / नहीं"),
            ("3 मिनट पूरे हुए। क्या यह स्टेप पूरा हुआ?", "क्या यह स्टेप पूरा हुआ? / यह स्टेप पूरा हुआ? / स्टेप पूरा हुआ / यह step पूरा हुआ? / 3 मिनट पूरे हुए", "हाँ / हाँ, हो गया / यह स्टेप हो गया / हाँ पूरा हुआ / अभी नहीं"),
            ("இது சர்க்கரை தானா?", "இது சர்க்கரை தானா? / சர்க்கரை தானா? / இது சர்க்கரை", "சர்க்கரை / ஆமா / ஆமா சர்க்கரை / இல்ல / சர்க்கரை தான் / இல்ல, உப்பு"),
            ("உப்பு சேர்த்தீங்களா?", "உப்பு சேர்த்தீங்களா?", "உப்பு / ஆமா / உப்பு சேர்த்தேன் / சேர்த்துட்டேன் / இல்ல"),
            ("3 நிமிடம் கடந்துவிட்டது. இந்த ஸ்டெப் முடிஞ்சுதா?", "இந்த ஸ்டெப் முடிஞ்சுதா? / இந்த step முடிஞ்சுதா? / step முடிஞ்சுதா / 3 நிமிடம் கடந்துவிட்டது", "ஆமா / முடிஞ்சுது / இந்த ஸ்டெப் முடிஞ்சுது / step முடிஞ்சிடுச்சு / இன்னும் இல்ல"),
            ("ಇದು ಸಕ್ಕರೆ ತಾನೆ?", "ಇದು ಸಕ್ಕರೆ ತಾನೆ? / ಸಕ್ಕರೆ ತಾನೆ? / ಇದು ಸಕ್ಕರೆ", "ಸಕ್ಕರೆ / ಹೌದು / ಹೌದು ಸಕ್ಕರೆ / ಇಲ್ಲ / ಇಲ್ಲ, ಉಪ್ಪು"),
            ("ಉಪ್ಪು ಹಾಕಿದ್ದೀರಾ?", "ಉಪ್ಪು ಹಾಕಿದ್ದೀರಾ?", "ಉಪ್ಪು / ಹೌದು / ಹಾಕಿದ್ದೀನಿ / ಉಪ್ಪು ಹಾಕಿದೆ / ಇಲ್ಲ"),
            ("3 ನಿಮಿಷ ಕಳೆಯಿತು. ಈ ಹಂತ ಮುಗಿಯಿತಾ?", "ಈ ಹಂತ ಮುಗಿಯಿತಾ? / ಹಂತ ಮುಗಿಯಿತಾ? / 3 ನಿಮಿಷ ಕಳೆಯಿತು", "ಹೌದು / ಮುಗಿಯಿತು / ಈ ಹಂತ ಮುಗಿಯಿತು / ಹೌದು ಮುಗಿಯಿತು / ಇನ್ನೂ ಇಲ್ಲ")]):
            for texts, expected in ((each(echoes), "echo"), (each(answers), "stop")):
                for intent in ("question", "next"):
                    out = self.ask([[t, {"saying": saying, "intent": intent, "open": "done?"}] for t in texts])
                    self.assertEqual([(t, v) for t, v in zip(texts, out) if v != expected], [], f"{saying} {intent}")
        self.assertEqual(self.ask([["यह चीनी है", {"saying": "क्या यह चीनी है?", "intent": "yes", "open": "ask"}], ["sugar", {"saying": "Is it sugar?", "intent": "ignore", "open": "ask"}]]), ["stop", "stop"])

    def test_a_yes_is_known_without_the_model(self):
        code = f"const B = require({json.dumps(str(STATIC / 'barge.js'))}); console.log(JSON.stringify(['okay', 'சரி', 'haan theek hai', 'hmm', 'okay but why', ''].map(B.yes)))"
        self.assertEqual(json.loads(subprocess.run(["node", "-"], input=code, capture_output=True, text=True, check=True, timeout=30).stdout), [True, True, True, False, False, False])


# audio.js in a room that is not there: blocks of 43 ms go in, and it is written down what the loudspeaker does
ROOM = r"""
globalThis.document = { addEventListener() {}, hidden: false }; globalThis.dispatchEvent = () => {};
let now = 0, node, starts = [], sources = []; const RATE = 48000, param = v => ({ value: v, setTargetAtTime(x) { this.value = x; }, setValueAtTime() {} }), tie = o => Object.assign(o, { connect() {}, disconnect() {} });
class Ctx {
  constructor() { this.sampleRate = RATE; this.destination = {}; } get currentTime() { return now; } resume() { return Promise.resolve(); }
  createGain() { return tie({ gain: param(1) }); } createOscillator() { return tie({ frequency: param(0), start() {}, stop() {} }); } createMediaStreamSource() { return tie({}); } createScriptProcessor(size) { return node = tie({ size }); }
  createBufferSource() { const s = tie({ start(_, at) { this.at = at; starts.push(+at.toFixed(2)); }, stop() { this.gone = true; } }); sources.push(s); return s; }
  async decodeAudioData() { const x = new Float32Array(RATE * 6); for (let i = 0; i < x.length; i++) x[i] = .2 * Math.sin(i / 20) * (i % 48000 > 40000 ? 0 : 1); return { sampleRate: RATE, getChannelData: () => x }; }
}
globalThis.window = { AudioContext: Ctx }; Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices: { getUserMedia: async () => ({ getAudioTracks: () => [{}], getTracks: () => [] }) } } });
const later = () => new Promise(r => setTimeout(r)), heard = []; const open = [], answer = () => open.splice(0).forEach(f => f()); let phase = 0;
const block = kind => { const x = new Float32Array(node.size); for (let i = 0; i < x.length; i++, phase++) x[i] = kind === 'voice' ? [1, 2, 3, 4].reduce((s, n) => s + .1 / n * Math.sin(6.283 * 180 * n * phase / RATE), 0) : (Math.random() - .5) * (kind === 'clatter' ? 1 : .002); now += x.length / RATE; node.onaudioprocess({ inputBuffer: { getChannelData: () => x } }); };
const hear = async (kind, ms) => { for (let t = 0; t < ms; t += 43) { block(kind); await later(); } };
const Voice = eval(require('fs').readFileSync(FILE, 'utf8') + ';Voice'), out = {};
(async () => {
  await Voice.init((wav, during) => { heard.push(during); return new Promise(r => open.push(r)); }); await hear('quiet', 500);
  const say = async options => { let ended = false; Voice.play([''], options).then(() => { ended = true; }); await later(); await hear('quiet', 2000); return () => ended; };
  let ended = await say(); await hear('clatter', 90); out.clatter = Voice.held; await hear('quiet', 600); out.nothingSent = heard.length;
  await hear('voice', 220); out.quick = Voice.held; await hear('voice', 300); await hear('quiet', 500); out.sent = heard.slice(); out.still = Voice.held; Voice.resume(); out.on = !Voice.held; out.from = starts.slice(-1)[0]; answer(); await later();
  await hear('quiet', 1000); await hear('voice', 500); out.again = Voice.held; Voice.stop(); await later(); out.ended = ended(); out.free = !Voice.held;
  ended = await say({ urgent: true }); await hear('voice', 500); out.warning = [Voice.held, sources.slice(-1)[0].gone || false]; Voice.stop(); await later();
  ended = await say(); await hear('voice', 500); await hear('quiet', 500); answer(); await later(); await later(); out.forgotten = !Voice.held;
  Voice.stop(); await later(); console.log(JSON.stringify(out)); process.exit();
})();
"""


@unittest.skipUnless(shutil.which("node"), "needs node")
class AudioTests(unittest.TestCase):
    def test_the_sound_stops_for_a_voice_and_goes_on(self):
        code = f"const FILE = {json.dumps(str(STATIC / 'audio.js'))};" + ROOM
        out = json.loads(subprocess.run(["node", "-"], input=code, capture_output=True, text=True, check=True, timeout=60).stdout)
        self.assertFalse(out["clatter"], "one clatter of a pan is no voice")
        self.assertEqual(out["nothingSent"], 0)
        self.assertTrue(out["quick"], "it is quiet a fifth of a second after the first sound")
        self.assertEqual(out["sent"], [True], "the page is told that the app was talking")
        self.assertTrue(out["still"], "it waits for the page")
        self.assertTrue(out["on"])
        self.assertTrue(1.5 < out["from"] < 2.7, f"a little before the place where it was held: {out['from']}")
        self.assertTrue(out["again"] and out["ended"] and out["free"], "stop() ends the clip and its promise")
        self.assertEqual(out["warning"], [False, False], "a warning is not silenced")
        self.assertTrue(out["forgotten"], "a page that decides nothing does not leave it silent")


if __name__ == "__main__":
    unittest.main()
