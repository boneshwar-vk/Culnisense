"""What the things in a recipe are called and what they look like, and what goes into the pan in which step.

For our own dishes that is written by hand (ADDS in recipes_data.py). For a recipe that someone added it is read from its words, without a model."""
import re
from .recipes_data import ADDS

# id: (name on the screen and in the voice, what it looks like for the eyes, other words for it in a recipe).
# The names are those of the products in static/stock.js where there is one, because they are translated already. The ids of what cannot be seen
# once it is in the pan begin with sugar, salt, jaggery or hing (HIDDEN in static/chef.js).
FOODS = {
    # liquids and fats
    "water": ("Water", "water, clear, in any vessel", ""),
    "milk": ("Milk", "milk, a thin white liquid", "full cream milk, whole milk, cream milk"),
    "oil": ("Cooking oil", "cooking oil, a clear yellow liquid", "oil, vegetable oil, sunflower oil, olive oil, groundnut oil, peanut oil, sesame oil, coconut oil"),
    "mustardoil": ("Mustard oil", "mustard oil, a clear deep yellow liquid", ""),
    "ghee": ("Ghee", "ghee, a pale yellow grainy fat, or a clear golden liquid when melted", "clarified butter"),
    "butter": ("Butter", "butter, a smooth yellow block or cube", ""),
    "cream": ("Fresh cream", "cream, a thick white liquid", "cream, malai"),
    "curd": ("Curd", "curd, thick, white and soft", "yogurt, yoghurt, dahi"),
    "buttermilk": ("Buttermilk", "buttermilk, a thin white liquid", ""),
    "coconutmilk": ("Coconut milk", "coconut milk, a thick white liquid", ""),
    "condensed": ("Condensed milk", "condensed milk, thick, pale yellow and sticky", ""),
    "icecream": ("Ice cream", "ice cream in scoops", ""),
    "stock": ("Stock", "stock, a clear brown or yellow liquid", "broth, chicken stock, vegetable stock, chicken broth, vegetable broth"),
    "vinegar": ("Vinegar", "vinegar, a thin clear liquid from a small bottle", ""),
    "soysauce": ("Soy sauce", "soy sauce, a thin black liquid from a small bottle", "soya sauce"),
    "ketchup": ("Tomato ketchup", "tomato ketchup, a thick red sauce", "ketchup, tomato sauce"),
    "honey": ("Honey", "honey, thick, golden and clear", ""),
    "wine": ("Wine", "wine, a red or clear liquid from a bottle", "red wine, white wine"),
    # spices
    "turmeric": ("Turmeric powder", "turmeric, a bright yellow powder", "turmeric, haldi"),
    "chilli": ("Red chilli powder", "chilli powder, a red powder", "chilli powder, chili powder, chile powder, cayenne, cayenne pepper, lal mirch"),
    "kashmiri": ("Kashmiri chilli powder", "Kashmiri chilli powder, a bright red powder", "kashmiri chili powder, kashmiri red chilli powder, paprika"),
    "coriander": ("Coriander powder", "coriander powder, a pale brown powder", "ground coriander, dhania powder"),
    "corianderseed": ("Coriander seeds", "coriander seeds, small round pale brown balls", "dhania seeds"),
    "cumin": ("Cumin seeds", "cumin seeds, thin and brown", "cumin, jeera"),
    "cuminpowder": ("Cumin powder", "cumin powder, a brown powder", "ground cumin, jeera powder"),
    "mustard": ("Mustard seeds", "mustard seeds, tiny black or brown balls", "mustard, rai"),
    "garam": ("Garam masala", "garam masala, a brown powder", ""),
    "sambarpowder": ("Sambar powder", "sambar powder, an orange brown powder", "sambar masala"),
    "rasampowder": ("Rasam powder", "rasam powder, a brown powder", ""),
    "chanamasala": ("Chana masala powder", "chana masala, a dark brown powder", "chole masala, chana masala"),
    "biryanimasala": ("Biryani masala", "biryani masala, a brown powder", ""),
    "pavbhajimasala": ("Pav bhaji masala", "pav bhaji masala, a red brown powder", ""),
    "godamasala": ("Goda masala", "goda or misal masala, a dark brown powder", "misal masala"),
    "chaatmasala": ("Chaat masala", "chaat masala, a grey brown powder", ""),
    "periperi": ("Peri peri masala", "peri peri masala, an orange red powder", "peri peri"),
    "noodlemasala": ("Noodle masala", "the masala of the noodles, a brown powder from a small sachet", "masala sachets, tastemaker"),
    "pepper": ("Black pepper", "black pepper, dark grains or a grey black powder", "pepper, white pepper, peppercorns"),
    "hing": ("Hing", "hing, a pale yellow powder from a small box", "asafoetida, asafetida"),
    "cardamom": ("Cardamom", "cardamom, small green pods, whole or crushed", "cardamoms, elaichi"),
    "cardamompowder": ("Cardamom powder", "cardamom powder, a grey green powder", "ground cardamom, elaichi powder"),
    "clove": ("Cloves", "cloves, small dark brown nails", ""),
    "cinnamon": ("Cinnamon", "cinnamon, a brown stick of bark", "cinnamon stick"),
    "bay": ("Bay leaves", "bay leaf, a long dry green brown leaf", "bay leaf"),
    "staranise": ("Star anise", "star anise, a dark brown star", ""),
    "wholespices": ("Whole garam masala", "whole spices: bay leaf, cinnamon stick, cloves, green cardamoms, star anise", ""),
    "redchilli": ("Dry red chillies", "dried red chillies, long, dark red and wrinkled",
                  "dried red chillies, dry red chilli, dried red chilli, dried red chilies, red chillies, dried chillies, dry chillies, chilli flakes, chili flakes, red pepper flakes"),
    "fenugreek": ("Fenugreek seeds", "fenugreek seeds, small and yellow brown", "methi seeds"),
    "fennel": ("Fennel seeds", "fennel seeds, thin and green", "saunf"),
    "ajwain": ("Ajwain", "ajwain, tiny grey brown seeds", "carom seeds"),
    "amchur": ("Amchur", "amchur, a pale brown powder", "dry mango powder"),
    "methi": ("Kasuri methi", "kasuri methi, dried dark green leaves in crumbs", "dried fenugreek leaves"),
    "saffron": ("Saffron", "saffron, thin dark red threads", "kesar"),
    "gingerpowder": ("Dry ginger powder", "dry ginger, a pale powder", "ground ginger, ginger powder"),
    "sesame": ("Sesame seeds", "sesame seeds, tiny flat and white", "til"),
    "oregano": ("Herbs", "herbs, small dry or fresh green leaves", "herbs, oregano, basil, thyme, rosemary, parsley, dill, sage"),
    # what is sweet or salty
    "sugar": ("Sugar", "sugar, white or pale grains", "brown sugar, caster sugar"),
    "jaggery": ("Jaggery", "jaggery, brown lumps or brown crumbs", "gur"),
    "salt": ("Salt", "salt, a fine white powder", "table salt, sea salt"),
    "saltrock": ("Rock salt", "rock salt, white or pale pink grains", "sendha namak"),
    "saltblack": ("Black salt", "black salt, a pale pink grey powder", "kala namak"),
    # from the garden
    "onion": ("Onions", "onion, whole, sliced or chopped, white to pink", "red onion"),
    "smallonion": ("Sambar onions", "small round onions, peeled, whole", "shallots, pearl onions, baby onions"),
    "springonion": ("Spring onions", "spring onions, thin green and white rings or stalks", "green onions, green onion, scallions"),
    "tomato": ("Tomatoes", "tomato, red, whole, chopped or crushed", "tomatos, cherry tomatoes"),
    "tomatopaste": ("Tomato paste", "tomato paste, thick and dark red", "tomato puree"),
    "potato": ("Potatoes", "potato, pale yellow pieces, or whole and brown", ""),
    "ginger": ("Ginger", "ginger, pale yellow, chopped, grated, or a knobbly root", ""),
    "garlic": ("Garlic", "garlic, white cloves, or small white pieces", "garlic cloves, clove garlic, clove of garlic"),
    "paste": ("Ginger garlic paste", "ginger garlic paste, pale, wet and thick", "ginger-garlic paste, ginger and garlic paste"),
    "greenchilli": ("Green chillies", "green chillies, thin and green, whole, slit or chopped", "green chilli, green chilies, green chili, serrano, jalapeno"),
    "leaves": ("Coriander leaves", "coriander leaves, fresh and green, often chopped", "cilantro, fresh coriander, coriander"),
    "mint": ("Mint leaves", "mint, fresh green leaves", "mint, mint and coriander leaves"),
    "curry": ("Curry leaves", "curry leaves, small, shiny and dark green, often on a stem", ""),
    "lemon": ("Lemons", "lemon or lime, yellow or green, whole, cut, or its juice", "lemon juice, lime, lime juice"),
    "carrot": ("Carrots", "carrot, orange pieces or strips", ""),
    "beans": ("Beans", "green beans, thin and green, often cut small", "french beans, green beans"),
    "peas": ("Green peas", "green peas, small green balls", "peas"),
    "cauliflower": ("Cauliflower", "cauliflower, white florets", "gobi"),
    "cabbage": ("Cabbage", "cabbage, pale green shreds", ""),
    "okra": ("Okra", "okra, green pods, whole or in rings", "bhindi, lady finger"),
    "brinjal": ("Brinjal", "brinjal, purple outside and pale inside, whole or in slices", "eggplant, aubergine"),
    "capsicum": ("Capsicum", "capsicum, shiny pieces, green, red or yellow", "bell pepper, red pepper, green pepper"),
    "spinach": ("Spinach", "spinach, dark green leaves", "palak"),
    "spinachpaste": ("Spinach paste", "spinach paste, thick and bright green", ""),
    "cucumber": ("Cucumber", "cucumber, green outside and pale inside", ""),
    "mushroom": ("Mushrooms", "mushrooms, white or brown, whole or sliced", ""),
    "corn": ("Sweet corn", "sweet corn, small yellow grains", "corn"),
    "vegetables": ("Mixed vegetables", "mixed vegetables in small pieces, orange, green and white", "vegetables"),
    "coconut": ("Coconut", "coconut, white, grated or in thin pieces", "grated coconut"),
    "drycoconut": ("Dry coconut", "dry coconut, white shreds or flakes", "desiccated coconut"),
    "pomegranate": ("Pomegranate", "pomegranate seeds, small, red and shiny", ""),
    "banana": ("Bananas", "banana, yellow outside, pale slices", ""),
    "tamarind": ("Tamarind", "tamarind, a dark brown lump, or its brown water", "imli"),
    # nuts, grains and dals
    "cashew": ("Cashews", "cashews, pale and curved", "cashew nuts, kaju"),
    "almond": ("Almonds", "almonds, brown or white, whole or in slices", ""),
    "raisin": ("Raisins", "raisins, small, wrinkled, golden or dark", "kishmish"),
    "peanut": ("Peanuts", "peanuts, small and brown or pale", "groundnuts"),
    "pistachio": ("Pistachios", "pistachios, green pieces", ""),
    "makhana": ("Makhana", "makhana, white puffed balls with brown spots", "fox nuts"),
    "toordal": ("Toor dal", "toor dal, yellow, cooked soft or in dry halves", "dal, lentils"),
    "moongdal": ("Moong dal", "moong dal, small, yellow and flat", ""),
    "uraddal": ("Urad dal", "urad dal, small, white and split", ""),
    "chanadal": ("Chana dal", "chana dal, yellow split grains", ""),
    "chickpeas": ("Chickpeas", "chickpeas, round and pale brown", "chana, garbanzo beans, chole"),
    "rajma": ("Rajma", "rajma, dark red kidney beans", "kidney beans"),
    "mothbeans": ("Moth beans", "sprouted moth beans, small and brown with white tails", "matki, sprouts"),
    "rice": ("Rice", "rice, white grains, raw or cooked", "basmati rice"),
    "puffedrice": ("Puffed rice", "puffed rice, light white grains", "murmura"),
    "poha": ("Poha", "poha, flat white flakes of rice", "flattened rice"),
    "rava": ("Rava", "rava, pale coarse grains", "semolina, sooji, suji"),
    "vermicelli": ("Vermicelli", "vermicelli, thin short pale brown threads", "semiya"),
    "sabudana": ("Sabudana", "sabudana, small white pearls", "tapioca pearls"),
    "atta": ("Atta", "atta, a pale brown flour", "whole wheat flour"),
    "maida": ("Maida", "flour, a fine white powder", "flour, plain flour, all purpose flour, all-purpose flour"),
    "besan": ("Besan", "besan, a pale yellow flour", "gram flour, chickpea flour"),
    "riceflour": ("Rice flour", "rice flour, a fine white powder", ""),
    "cornflour": ("Corn flour", "corn flour, a very fine white powder", "cornflour, cornstarch, corn starch"),
    "bakingsoda": ("Baking soda", "baking soda, a fine white powder", ""),
    "bakingpowder": ("Baking powder", "baking powder, a fine white powder", ""),
    "batter": ("Dosa batter", "batter, white and thick, in a ladle or a bowl", "batter"),
    "noodles": ("Noodles", "noodles, long and pale, or a dry block", "pasta, spaghetti, macaroni"),
    "maggi": ("Instant noodles", "instant noodles, a dry pale yellow block", "maggi"),
    "bun": ("Buns", "round soft buns, brown on top", "bun"),
    "pav": ("Pav", "pav, soft square bread rolls, brown on top", ""),
    "bread": ("Bread", "bread, slices or crumbs", "breadcrumbs, bread crumbs"),
    "sev": ("Sev", "sev, thin crisp yellow threads", "besan sev"),
    "farsan": ("Farsan", "farsan, a crisp yellow and brown mix", ""),
    # the rest
    "tea": ("Tea leaves", "tea leaves or tea powder, dark brown or black grains", "tea, tea powder, chai patti"),
    "coffee": ("Coffee powder", "coffee powder, dark brown", "coffee"),
    "paneer": ("Paneer", "paneer, white cubes or crumbs of fresh cheese", "cottage cheese, tofu"),
    "cheese": ("Cheese", "cheese, yellow or white, in slices or shreds", "parmesan, mozzarella, cheddar"),
    "soya": ("Soya chunks", "soya chunks, brown and spongy", "soya"),
    "egg": ("Eggs", "eggs, whole, cracked, or beaten and yellow", "egg"),
    "chicken": ("Chicken", "chicken, pale pink pieces", ""),
    "mutton": ("Mutton", "mutton or other red meat, in pieces or minced", "lamb, beef, pork, bacon, ham, sausage, meat"),
    "fish": ("Fish", "fish or prawns, in pieces", "prawns, shrimp, salmon"),
    "greenchutney": ("Green chutney", "green chutney, a thick green sauce", ""),
    "tamarindchutney": ("Tamarind chutney", "tamarind chutney, a thick dark brown sauce", ""),
}

SPICES = {"turmeric", "chilli", "kashmiri", "coriander", "cuminpowder", "garam", "sambarpowder", "rasampowder", "chanamasala", "biryanimasala", "pavbhajimasala",
          "godamasala", "chaatmasala", "periperi", "pepper", "hing", "amchur"}
GARDEN = {"carrot", "beans", "peas", "cauliflower", "cabbage", "capsicum", "potato", "corn", "mushroom"}
# "Add the spices" means all of them
GROUPS = {"spices": SPICES, "spice powders": SPICES, "masala powders": SPICES, "vegetables": GARDEN, "veggies": GARDEN,
          "whole spices": {"cardamom", "clove", "cinnamon", "bay", "staranise", "wholespices"}, "nuts": {"cashew", "almond", "pistachio", "raisin"}, "herbs": {"leaves", "mint", "oregano"}}


def one(word: str) -> str:
    """tomato and tomatoes are the same word."""
    return re.sub(r"(?<=[ho])es$|(?<=li)es$|(?<=[^s])s$", "", word) if len(word) > 3 else word


def words(text: str) -> list[str]:
    return [one(w) for w in re.findall(r"[a-z]+|\d+|[,.;:()&+/]", text.lower().replace("-", " "))]


def known(name: str, also: str) -> list[tuple]:
    return [tuple(words(said)) for said in [name, *also.split(", ")] if said]


KNOWN = {said: i for i, (name, _, also) in FOODS.items() for said in known(name, also)}
GROUPS = {tuple(words(k)): v for k, v in GROUPS.items()}
BETWEEN = set(words("a an and chopped crushed few fresh green ground half inch large little one quarter small some tbsp teaspoon tablespoon tsp two")) | {",", "&", "+"}      # "salt and half tsp pepper": two foods in one line
PLAIN = set(words("""a about an and big bunch can clove cold cooked crushed cube cup cut dash dried dry few finely for fresh freshly fried g glass gram grated ground half handful hot
    in inch into kg large lb litre little medium ml of or ounce oz packet peeled piece pinch pound quarter raw ripe roasted roughly sliced slice slit small soaked soft some spoon
    sprig stick strand tablespoon taste tbsp tea teaspoon the thick thin thinly three third to tsp two warm whole with chopped diced minced boiled one four five six"""))


def find(said: list[str], names: dict[tuple, str] = KNOWN) -> list[tuple[int, int, str]]:
    """(from, to, id) of every food in a text, the longest name first: "ginger garlic paste" is not ginger."""
    out, i, most = [], 0, max(map(len, names), default=0)
    while i < len(said):
        n = next((n for n in range(min(most, len(said) - i), 0, -1) if tuple(said[i:i + n]) in names), 0)
        if n:
            out.append((i, i + n, names[tuple(said[i:i + n])]))
        i += n or 1
    return out


def in_line(line: str) -> list[tuple[str, str, str]]:
    """(id, name, looks) of what one line of the ingredients asks for: mostly one thing, "salt and pepper" are two. A food nobody has described here goes by its own name."""
    said = words(line)
    found = find(said)
    if found:
        ids, end = [found[0][2]], found[0][1]
        for a, b, i in found[1:]:
            if a == end or not all(w in BETWEEN or w.isdigit() for w in said[end:a]):
                break
            ids.append(i)
            end = b
        return [(i, *FOODS[i][:2]) for i in dict.fromkeys(ids)]
    name = [w for w in re.findall(r"[a-z]+", re.split(r"[,(;:]", line.lower())[0]) if one(w) not in PLAIN][:3]
    return [("".join(name)[:16], " ".join(name).capitalize(), " ".join(name))] if name else []


# How a step says that something goes in, and that it is only got ready. After ADDED it may go in a second time
ADDED = set(words("add adding pour put sprinkle drizzle scatter slide"))
PUT = ADDED | set(words("""warm spread stir mix fry heat melt boil roast toast saute cook brown throw toss season combine whisk beat lay place squeeze drop crack tip blend grind marinate rub coat
    garnish top finish simmer steam bring temper fold crumble strain push use fill take make"""))
READY = set(words("chop cut slice peel wash rinse soak drain dice mince pat grate crush press serve keep reserve remove lift set discard slit turn flip"))
TALK = set(words("until till when once while before after without so as not"))
MORE = set(words("rest remaining more last other another extra again"))
ELSEWHERE = {"same", "their", "into", "onto", "under", "over", "from", "to"}


def read(recipe: dict) -> list[list[tuple[str, str, str, int]]]:
    """For a recipe without ADDS: (id, name, looks, line) of what each step says goes in. Something goes in once, unless a step asks for it again."""
    have = {}
    for n, line in enumerate(recipe["ingredients"]):
        for i, name, look in in_line(line):
            have.setdefault(i, (i, name, look, n))
    where = {said: [i] for said, i in [*KNOWN.items(), *((tuple(words(f[1])), i) for i, f in have.items())] if i in have}
    parts = {}                                       # "add the chillies", "stir in the cardamom", "chilli powder" for the one from Kashmir
    for i in have:
        name = words(have[i][1])
        for part in {tuple(name[1:]), tuple(name[-1:]), tuple(name[:1])} - {(), *((w,) for w in words("powder leaves masala seeds paste dry fresh green red black mixed whole sweet"))}:
            parts.setdefault(part, []).append(i)
    where = {**{said: ids for said, group in GROUPS.items() if (ids := [i for i in have if i in group])}, **parts, **where}
    put, steps = set(), []
    for s in recipe["steps"]:
        now = []
        for sentence in re.split(r"[.;!]", s["do"]):
            said = words(sentence)
            if said[:1] == ["if"]:                   # "If it looks dry, add water"
                continue
            foods, mode = find(said, where), ""
            for at, w in enumerate(said):
                ids = next((ids for a, _, ids in foods if a == at), None)
                if ids is None:
                    mode = "" if w == "," and mode == "talk" else w if w in PUT else "" if w in READY else "talk" if w in TALK else "stir" if w == "and" and mode == "talk" else mode
                    if w == "ingredient" and mode in PUT:
                        now += [i for i in have if i not in put and i not in now]
                elif mode in PUT and not ELSEWHERE & set(said[max(at - 3, 0):at]) and "if" not in "".join(f"{x} " for x in said[at:]).split(",")[0].split():
                    again = mode in ADDED or MORE & set(said[max(at - 4, 0):at])
                    now += [i for i in ids if i not in now and (i not in put or again)]
        put |= set(now)
        steps.append([have[i] for i in now])
    return steps


def written(recipe: dict) -> list[list[tuple[str, str, str, int]]]:
    lines = [[i for i, *_ in in_line(line)] for line in recipe["ingredients"]]
    return [[(i, *FOODS[i][:2], int(at) if at else next(n for n, ids in enumerate(lines) if i in ids)) for i, _, at in (x.partition("@") for x in step.split())]
            for step in ADDS[recipe["id"]].split("|")]


def adds(recipe: dict) -> list[list[tuple[str, str, str, int]]]:
    """For each step, (id, name, looks, line in the ingredients) of everything that goes in."""
    return written(recipe) if recipe["id"] in ADDS else read(recipe)


OVER = re.compile(r"\b(rim|boil(ing|s)? over|spill(ing|s)?|overflow(ing|s)?|ris(e|es|ing))\b", re.I)
# For recipes that somebody added: what can climb in the pot, what sets it going, and what ends it
FOAMS = r"milk|water|tea|chai|coffee|dal|lentils?|rice|pasta|spaghetti|macaroni|noodles|vermicelli|oats|porridge|soup|broth|stock|rasam|sambar|syrup|kheer|payasam|liquid|gravy"
BOILS = re.compile(r"\bboil(s|ing)?\b")
SIMMERS = re.compile(r"\b(simmer(s|ing)?|froth(ing|s)?)\b")
HEATS = re.compile(r"(?:\b([a-z]+) )?\b(?!cooking (?:oil|water))(?:cook|heat|reheat|warm|scald)(?:ing)?\b")
NOUNS = set("a at from gentle high in is lots low medium moderate of off on over some the until very with your".split())      # "on medium heat", "in warm milk": nothing is told to be heated
NOT = re.compile(r"\b(not|never|don't|dont|without|avoid|instead of)\b( let(ting)? (it|the \w+))?( to)?( \w+)?")
GREASE = re.compile(rf"\b(heat|warm|melt)(ing)?\b((?!\b({FOAMS})\b)[^,])*?\b(oil|ghee|butter|pan|kadai|wok|tawa|skillet|griddle)\b")
OTHER = re.compile(r"\b(cooked|boiled|leftover|steamed) (basmati |white |brown )?(rice|pasta|noodles|dal|lentils)\b|\brice (flour|paper)\b|\b(rose|soda) water\b|\b(condensed milk|milk powder|tea ?(spoons?|towel)|coffee mug)\b")
DRY = re.compile(r"\b(tawa|griddle|oven|bake|fry|roast|toast|grill)\b")
ASIDE = re.compile(r"\b(knead|dough|batter|flour|atta|maida|eggs?|beat|soak|wash|rinse|marinate|bowl|blend|grind)\b")
AWAY = re.compile(r"\b(drain|strain|serve|garnish|cool|chill|(turn|switch)( it| the \w+)? off|off the (heat|flame|stove)|(take|remove)[^,]* (off|from)|pour (over|into (the )?(mugs?|cups?|glass(es)?|bowls?)))\b")


def before_milk(recipe: dict, step: int) -> bool:
    """The milk goes in later. Until then it is only water or black tea, and nobody has to be told to stay close (chef.js has the same rule)."""
    milk = [any(re.search("milk|cream", i) for i, *_ in s) for s in adds(recipe)]
    return any(milk[step + 1:]) and not any(milk[:step + 1])


def rises(recipe: dict, step: dict) -> bool:
    """Something in this step can boil over. Our own dishes say so in "Watch for". Another recipe is read up to this step, because "bring to a boil" does not say what is in the pot."""
    if OVER.search(step.get("warn_if") or "") or recipe["id"] in ADDS:
        return bool(OVER.search(step.get("warn_if") or ""))
    cooked = [w for w in ("rice", "pasta", "noodles", "dal") if any(re.search(rf"\b(cooked|leftover)\b.*\b{w}\b|\b{w}\b.*\bcooked\b", line.lower()) for line in recipe["ingredients"])]
    pot, flame, hot, out = set(), False, False, False      # what is in the pot, whether it is on the flame, and whether there is milk in it then
    for s in recipe["steps"]:
        out = bool(BOILS.search(NOT.sub(" ", (s.get("look_for") or "").lower())))
        text = OTHER.sub(" ", NOT.sub(" ", s["do"].lower().replace("-", " ")))
        for said in re.split(r"[.;!]|\bthen\b|(\0)", AWAY.sub(".\0.", text)):
            if said == "\0":
                pot, flame, hot = set(), False, False
            elif said:
                bare = GREASE.sub(" ", said)
                here, aside = {m[0] for m in re.finditer(rf"\b({FOAMS})\b", bare)} - set(cooked), ASIDE.search(said)
                heats = any(m[1] not in NOUNS for m in HEATS.finditer(bare)) and not DRY.search(bare)
                now = bool(BOILS.search(bare) or (SIMMERS.search(bare) or heats) and (here or pot))
                flame = flame or now or heats or bare != said
                pot |= set() if aside else here
                hot = hot or "milk" in pot and (now or flame and not aside and "milk" in here)
                out |= now or hot
        if s is step or s == step:
            return out
    return False


RAW = "Raw rice"      # the key for the translations: in most languages raw and cooked rice are two words. In English both are "Rice"
# Names that are plural in these languages, so that the sentence around them is too. The others are said in the singular there, as "प्याज़" and "हरी मिर्च" are
MANY = {
    "hi-IN": {"Sambar onions", "Tomatoes", "Potatoes", "Beans", "Mushrooms", "Mixed vegetables", "Cashews", "Almonds", "Puffed rice", "Noodles", "Instant noodles", "Buns", "Soya chunks", "Eggs", "Herbs"},
    "mr-IN": {"Onions", "Sambar onions", "Tomatoes", "Potatoes", "Green chillies", "Dry red chillies", "Coriander seeds", "Fenugreek seeds", "Sesame seeds", "Green peas", "Brinjal", "Mushrooms",
              "Mixed vegetables", "Bananas", "Cashews", "Almonds", "Raisins", "Peanuts", "Pistachios", "Chickpeas", RAW, "Puffed rice", "Poha", "Vermicelli", "Noodles", "Instant noodles", "Buns",
              "Soya chunks", "Eggs", "Fish", "Herbs"},
    "pa-IN": {"Onions", "Sambar onions", "Spring onions", "Tomatoes", "Potatoes", "Green chillies", "Dry red chillies", "Carrots", "Beans", "Green peas", "Mushrooms", "Mixed vegetables", "Bananas",
              "Cashews", "Almonds", "Makhana", "Chickpeas", "Rajma", "Rice", RAW, "Puffed rice", "Vermicelli", "Noodles", "Instant noodles", "Buns", "Soya chunks", "Eggs", "Herbs"},
}


def spoken(recipe: dict, i: str, name: str, line: int) -> str:
    """The name to translate."""
    return RAW if i == "rice" and not re.search(r"\b(cooked|leftover|steamed|boiled)\b", recipe["ingredients"][line].lower()) else name
