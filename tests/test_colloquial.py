"""What reaches the voice is said the way people talk at home (app/colloquial.py). The page keeps the written form."""
import json
import re
import unittest
from unittest.mock import patch

from app import brain, colloquial, config, main, sarvam_api as sv
from app.colloquial import talk

MADE = json.loads((config.ROOT / "app" / "translations.json").read_text(encoding="utf-8"))


class Colloquial(unittest.TestCase):
    def test_the_cook_is_not_told_to_watch(self):
        for said, lang, left in (("இன்னும் ரெண்டு நிமிஷம். நல்லா நுரை வருதான்னு பாருங்க.", "ta-IN", "இன்னும் ரெண்டு நிமிஷம்."), ("Two more minutes. Keep watching the edges.", "en-IN", "Two more minutes."),
                                 ("Watch the pan.", "en-IN", "Watch the pan."), ("உப்பு போட்டு பாருங்க.", "ta-IN", "உப்பு போட்டு பாருங்க."), ("दो मिनट और। देखते रहिए।", "hi-IN", "दो मिनट और।")):
            self.assertEqual(colloquial.no_watching(said, lang), left)

    def test_tamil_is_spoken_and_not_written(self):
        for written, said in {
            "தீயைக் குறைத்து, சிறிது நேரம் கொதிக்கவிட்டு, அடுப்பை அணைத்து வடிகட்டுங்கள்.": "தீயைக் குறைச்சு, கொஞ்ச நேரம் கொதிக்கவிட்டு, அடுப்பை அணைச்சு வடிகட்டுங்க.",
            "இது பொங்குகிறது. இப்போதே தீயைக் குறையுங்கள்.": "இது பொங்குது. இப்பவே தீயைக் குறைங்க.",
            "3 நிமிடம் கடந்துவிட்டது.": "3 நிமிஷம் ஆயிடுச்சு.",
            "பால் ஊற்றி, பக்கத்திலேயே நின்று கவனியுங்கள்.": "பால் ஊத்தி, பக்கத்திலேயே நின்னு கவனிங்க.",
            "ஆனதும் “அடுத்து” என்று சொல்லுங்கள்.": "ஆனதும் “அடுத்து”ன்னு சொல்லுங்க.",
        }.items():
            self.assertEqual(talk(written, "ta-IN"), said)
        self.assertEqual(talk("உங்கள் கடாய்", "ta-IN"), "உங்கள் கடாய்")               # "your" is no order

    def test_hindi_and_english(self):
        self.assertEqual(talk("आँच धीमी करें, गैस बंद करें और छान लें।", "hi-IN"), "गैस धीमी कीजिए, गैस बंद कीजिए और छान लीजिए।")
        self.assertEqual(talk("कृपया बर्तन में न डालें।", "hi-IN"), "बर्तन में मत डालिए।")
        self.assertEqual(talk("It does not look done yet. I am watching it.", "en-IN"), "It doesn't look done yet. I'm watching it.")

    def test_no_shipped_line_stays_written_and_twice_changes_nothing(self):
        for lang, lines in MADE.items():
            for line in lines.values():
                self.assertEqual(talk(talk(line, lang), lang), talk(line, lang))
                self.assertEqual(re.findall(r"“[^”]*”|\{\w\}|\d+", talk(line, lang)), re.findall(r"“[^”]*”|\{\w\}|\d+", line))      # commands, names and numbers
        self.assertEqual([t for t in map(lambda x: talk(re.sub("“[^”]*”", "", x), "ta-IN"), MADE["ta-IN"].values()) if re.search("ுங்கள்(?![\u0B80-\u0BFF])|கிறது(?![\u0B80-\u0BFF])", t)], [])

    def test_the_voice_gets_the_spoken_words_and_the_page_is_told_them(self):
        with patch.object(sv, "speak", return_value=b"RIFF") as voice:
            out = main.say("தண்ணீரைக் கொதிக்க வையுங்கள்.", "ta-IN", False)
        self.assertEqual((voice.call_args[0][0], out["text"]), ("தண்ணியைக் கொதிக்க வைங்க.",) * 2)

    def test_the_models_are_told_how(self):
        self.assertEqual(set(colloquial.HOW), set(brain.LANG_NAMES))
        self.assertIn("போடுங்க", brain.situation(None, 0, "ta-IN"))

    def test_mayura_first_and_the_formal_model_if_it_fails(self):
        with patch.object(sv, "_talk", return_value="பேச்சு") as talks, patch.object(sv, "translate", return_value="எழுத்து"):
            self.assertEqual(sv.translate_talk("Stir.", "ta-IN"), "பேச்சு")
            talks.side_effect = ValueError()
            self.assertEqual(sv.translate_talk("Stir.", "ta-IN"), "எழுத்து")


if __name__ == "__main__":
    unittest.main()
