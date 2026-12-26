"""Team-written Indian recipes with visual cues. Safe to publish.

Step tuple: (instruction, what shows it is done, warning sign, minutes).
An empty cue means the camera cannot judge it, so the timer is used.
Hand-check the cues on your own stove before demoing a dish.
"""


def R(rid, name, region, ingredients, steps, diet="vegetarian"):
    return {"id": rid, "name": name, "region": region, "diet": diet, "ingredients": ingredients,
            "steps": [{"do": d, "look_for": l, "warn_if": w, "minutes": m} for d, l, w, m in steps]}


SMOKE = "heavy smoke or food turning black"
BOILOVER = "liquid rising to the rim and about to spill"

RECIPES = [
    R("tomato-rice", "Tomato rice", "South", ["1 cup rice, cooked", "3 tomatoes", "1 onion", "2 tbsp oil", "1 tsp mustard seeds", "curry leaves", "1 tsp chilli powder", "half tsp turmeric", "salt"], [
        ("Heat the oil and add the mustard seeds.", "mustard seeds popping or visibly crackled", SMOKE, 2),
        ("Add curry leaves and chopped onion. Stir now and then.", "onion evenly light golden brown", SMOKE, 6),
        ("Add the chopped tomatoes, turmeric, chilli powder and salt.", "tomatoes soft, broken down and mushy", SMOKE, 7),
        ("Cook until the oil separates from the masala.", "thick paste with oil visible at the edges", SMOKE, 3),
        ("Add the cooked rice and mix gently. Turn off the stove.", "rice evenly coated in the red masala", SMOKE, 3)]),
    R("onion-sambar", "Onion sambar", "South", ["half cup toor dal, cooked", "10 small onions", "1 tomato", "tamarind water", "2 tsp sambar powder", "tempering spices", "salt"], [
        ("Heat oil and fry the peeled onions.", "onions glossy and lightly golden", SMOKE, 5),
        ("Add tomato, tamarind water, sambar powder and salt.", "liquid boiling steadily", BOILOVER, 3),
        ("Let it simmer until the raw smell goes.", "liquid slightly reduced with onions tender", BOILOVER, 8),
        ("Add the cooked dal and stir.", "uniform sambar just starting to froth", BOILOVER, 5)]),
    R("tea", "Tea", "All India", ["1 cup water", "half cup milk", "2 tsp tea leaves", "2 tsp sugar"], [
        ("Boil the water.", "water at a rolling boil", BOILOVER, 3),
        ("Add tea leaves and sugar.", "water turned deep brown", BOILOVER, 2),
        ("Add milk and watch closely.", "tea rising up with froth", BOILOVER, 3),
        ("Lower the flame, simmer briefly, turn off and strain.", "even light brown colour", BOILOVER, 2)]),
    R("masala-chai", "Masala chai", "All India", ["1 cup water", "1 cup milk", "2 tsp tea leaves", "sugar", "ginger", "1 cardamom"], [
        ("Boil water with crushed ginger and cardamom.", "water at a rolling boil", BOILOVER, 4),
        ("Add tea leaves and sugar.", "water turned deep brown", BOILOVER, 2),
        ("Add milk and watch closely.", "tea rising up with froth", BOILOVER, 3),
        ("Lower the flame and simmer, then strain.", "even rich caramel brown colour", BOILOVER, 2)]),
    R("lemon-rice", "Lemon rice", "South", ["cooked rice", "1 lemon", "peanuts", "mustard seeds", "turmeric", "green chilli", "salt"], [
        ("Heat oil, add mustard seeds.", "mustard seeds popping", SMOKE, 2),
        ("Fry peanuts, chilli and curry leaves.", "peanuts golden", SMOKE, 3),
        ("Turn off the stove, add turmeric, salt and lemon juice.", "", SMOKE, 1),
        ("Mix in the rice gently.", "rice evenly yellow", SMOKE, 3)]),
    R("jeera-rice", "Jeera rice", "North", ["1 cup basmati rice", "2 cups water", "2 tsp cumin", "ghee", "salt"], [
        ("Heat ghee and add cumin.", "cumin darkened a shade and sizzling", SMOKE, 1),
        ("Add soaked rice, water and salt. Bring to a boil.", "water boiling around the rice", BOILOVER, 6),
        ("Cover and cook on low.", "", BOILOVER, 12),
        ("Rest it, then fluff with a fork.", "", SMOKE, 5)]),
    R("upma", "Rava upma", "South", ["1 cup rava", "2.5 cups water", "1 onion", "mustard seeds", "urad dal", "ginger", "salt"], [
        ("Dry roast the rava and set it aside.", "rava fragrant-looking and slightly off-white, not brown", SMOKE, 5),
        ("Temper mustard seeds and urad dal in oil.", "dal golden", SMOKE, 3),
        ("Add onion and ginger.", "onion translucent", SMOKE, 4),
        ("Add water and salt, bring to a boil.", "water at a rolling boil", BOILOVER, 4),
        ("Pour the rava slowly while stirring, then cover on low.", "thick upma that holds its shape", SMOKE, 4)]),
    R("poha", "Kanda poha", "West", ["2 cups poha", "1 onion", "peanuts", "mustard seeds", "turmeric", "lemon"], [
        ("Rinse the poha and let it drain.", "poha soft and fluffy, not mushy", "", 5),
        ("Heat oil, fry peanuts and mustard seeds.", "peanuts golden and seeds popped", SMOKE, 4),
        ("Add onion and turmeric.", "onion soft and translucent", SMOKE, 5),
        ("Add poha and salt, toss and cover briefly.", "poha evenly yellow", SMOKE, 4)]),
    R("omelette", "Masala omelette", "All India", ["2 eggs", "1 small onion", "green chilli", "coriander", "salt", "oil"], [
        ("Beat eggs with onion, chilli, coriander and salt.", "mixture uniform and slightly frothy", "", 3),
        ("Heat oil in the pan and pour the mixture.", "edges set and lifting", SMOKE, 3),
        ("Flip it gently.", "both sides set with golden patches, no runny egg", SMOKE, 2)], diet="egg"),
    R("plain-dosa", "Plain dosa", "South", ["dosa batter", "oil or ghee"], [
        ("Heat the pan, then spread a ladle of batter in circles.", "batter spread thin and round", SMOKE, 1),
        ("Drizzle oil and wait.", "edges brown and lifting from the pan", SMOKE, 3),
        ("Fold and take it off.", "dosa removed from the pan", SMOKE, 1)]),
    R("aloo-jeera", "Aloo jeera", "North", ["3 boiled potatoes", "cumin", "turmeric", "chilli powder", "coriander", "oil", "salt"], [
        ("Heat oil and add cumin.", "cumin darkened and sizzling", SMOKE, 2),
        ("Add cubed potatoes and spices.", "potatoes evenly coated", SMOKE, 3),
        ("Fry, turning now and then.", "potatoes with golden crisp edges", SMOKE, 8)]),
    R("dal-tadka", "Dal tadka", "North", ["1 cup cooked toor dal", "cumin", "garlic", "1 onion", "1 tomato", "ghee", "turmeric", "salt"], [
        ("Simmer the cooked dal with turmeric and salt.", "dal gently bubbling and smooth", BOILOVER, 5),
        ("In another pan heat ghee, add cumin and garlic.", "garlic light golden", SMOKE, 3),
        ("Add onion and tomato.", "tomato soft and masala thick", SMOKE, 7),
        ("Pour the tempering over the dal.", "tempering floating on the dal", SMOKE, 1)]),
    R("bhindi-fry", "Bhindi fry", "North", ["250 g okra", "1 onion", "turmeric", "chilli powder", "amchur", "oil", "salt"], [
        ("Heat oil and add dry, sliced okra.", "okra spread in the pan and sizzling", SMOKE, 2),
        ("Cook uncovered, stirring now and then.", "okra darker green, shrunk and no longer sticky", SMOKE, 10),
        ("Add onion and spices.", "onion soft and okra lightly browned", SMOKE, 6)]),
    R("semiya-payasam", "Semiya payasam", "South", ["half cup vermicelli", "3 cups milk", "sugar", "ghee", "cashews", "cardamom"], [
        ("Roast cashews and vermicelli in ghee.", "vermicelli golden brown", SMOKE, 4),
        ("Add milk and bring to a boil.", "milk rising and bubbling", BOILOVER, 7),
        ("Simmer and stir.", "vermicelli plump and milk slightly thick", BOILOVER, 8),
        ("Add sugar and cardamom.", "sugar dissolved and payasam creamy", BOILOVER, 3)]),
    R("vegetable-pulao", "Vegetable pulao", "North", ["1 cup rice", "mixed vegetables", "whole spices", "1 onion", "2 cups water", "salt"], [
        ("Fry whole spices and onion in oil.", "onion golden", SMOKE, 6),
        ("Add vegetables.", "vegetables glossy and bright", SMOKE, 4),
        ("Add rice, water and salt and bring to a boil.", "water boiling", BOILOVER, 5),
        ("Cover and cook on low.", "", SMOKE, 14)]),
    R("rasam", "Tomato rasam", "South", ["2 tomatoes", "tamarind water", "rasam powder", "cooked dal water", "mustard seeds", "curry leaves", "salt"], [
        ("Boil mashed tomatoes with tamarind water, rasam powder and salt.", "liquid boiling and tomato broken down", BOILOVER, 8),
        ("Add dal water and watch.", "froth forming on top, not yet at a full boil", BOILOVER, 4),
        ("Turn off and add a mustard tempering.", "tempering floating on top", SMOKE, 2)]),
    R("khichdi", "Moong dal khichdi", "North", ["half cup rice", "half cup moong dal", "cumin", "turmeric", "ghee", "salt", "3 cups water"], [
        ("Heat ghee and add cumin.", "cumin darkened a shade and sizzling", SMOKE, 1),
        ("Add washed rice and dal, turmeric, salt and water. Bring to a boil.", "water boiling steadily", BOILOVER, 6),
        ("Cover and cook on low.", "", BOILOVER, 20),
        ("Stir and mash lightly.", "soft porridge with no separate water", SMOKE, 2)]),
    R("egg-bhurji", "Egg bhurji", "All India", ["3 eggs", "1 onion", "1 tomato", "1 green chilli", "oil", "salt"], [
        ("Heat oil and fry the onion and chilli.", "onion soft and light golden", SMOKE, 4),
        ("Add tomato and salt.", "tomato soft and mushy", SMOKE, 3),
        ("Pour in the beaten eggs and keep scrambling.", "eggs set into soft curds with no liquid", SMOKE, 3)], diet="egg"),
    R("aloo-gobi", "Aloo gobi", "North", ["2 potatoes", "1 cauliflower", "cumin", "turmeric", "chilli powder", "oil", "salt"], [
        ("Heat oil and add cumin.", "cumin darkened a shade and sizzling", SMOKE, 1),
        ("Add potato pieces and fry.", "potato edges lightly golden", SMOKE, 6),
        ("Add cauliflower, spices and salt.", "florets evenly coated in yellow spice", SMOKE, 3),
        ("Cover and cook on low, stirring once or twice.", "", SMOKE, 12)]),
    R("chana-masala", "Chana masala", "North", ["2 cups boiled chickpeas", "1 onion", "2 tomatoes", "ginger garlic paste", "chana masala powder", "oil", "salt"], [
        ("Heat oil and fry the chopped onion.", "onion evenly golden brown", SMOKE, 7),
        ("Add ginger garlic paste and tomatoes.", "tomatoes soft, broken down and mushy", SMOKE, 6),
        ("Add masala powder, salt, chickpeas and a cup of water.", "liquid boiling steadily", BOILOVER, 4),
        ("Simmer until the gravy thickens.", "thick gravy coating the chickpeas", SMOKE, 8)]),
    R("paneer-butter-masala", "Paneer butter masala", "North", ["200 g paneer, cubed", "4 tomatoes", "1 onion", "10 cashews", "2 tbsp butter", "1 tsp ginger garlic paste", "1 tsp Kashmiri chilli powder", "half tsp garam masala", "3 tbsp cream", "salt"], [
        ("Melt half the butter and fry the onion and cashews.", "onion soft and light golden", SMOKE, 5),
        ("Add ginger garlic paste, tomatoes and salt. Cook until soft.", "tomatoes soft, broken down and mushy", SMOKE, 8),
        ("Turn off the flame, let it cool, then blend it smooth.", "", "", 5),
        ("Heat the rest of the butter, add the chilli powder and the blended gravy, and simmer.", "thick gravy with butter visible at the edges", SMOKE, 8),
        ("Add paneer, garam masala and cream. Stir gently, then turn off the stove.", "paneer evenly coated in smooth orange gravy", SMOKE, 3)]),
    R("paneer-bhurji", "Paneer bhurji", "North", ["200 g paneer, crumbled", "1 onion", "1 tomato", "turmeric", "chilli powder", "oil", "salt"], [
        ("Heat oil and fry the onion.", "onion soft and light golden", SMOKE, 4),
        ("Add tomato, turmeric, chilli powder and salt.", "tomato soft and mushy", SMOKE, 4),
        ("Add the paneer and stir gently.", "paneer evenly coloured", SMOKE, 3)]),
    R("curd-rice", "Curd rice", "South", ["1 cup cooked rice", "1 cup curd", "mustard seeds", "curry leaves", "green chilli", "salt"], [
        ("Mash the rice and mix in curd and salt.", "creamy white mixture", "", 3),
        ("Heat a little oil and add the mustard seeds.", "mustard seeds popping", SMOKE, 2),
        ("Add curry leaves and chilli, then pour over the rice.", "tempering spread on top of the rice", SMOKE, 1)]),
    R("rava-kesari", "Rava kesari", "South", ["half cup rava", "half cup sugar", "1 and a half cups water", "ghee", "cardamom", "cashews"], [
        ("Fry the cashews in ghee and set aside.", "cashews golden", SMOKE, 2),
        ("Roast the rava in ghee on low.", "rava slightly off-white, not brown", SMOKE, 5),
        ("Carefully add hot water and stir.", "rava swollen with no water left", SMOKE, 3),
        ("Add sugar, cardamom and cashews.", "glossy mass leaving the sides of the pan", SMOKE, 5)]),
    R("cabbage-poriyal", "Cabbage poriyal", "South", ["half cabbage, shredded", "mustard seeds", "urad dal", "green chilli", "grated coconut", "oil", "salt"], [
        ("Heat oil, add mustard seeds and urad dal.", "urad dal golden", SMOKE, 2),
        ("Add cabbage, chilli, salt and a splash of water.", "cabbage evenly mixed and starting to wilt", SMOKE, 3),
        ("Cover and cook on low.", "cabbage soft and translucent", SMOKE, 8),
        ("Add coconut and mix.", "coconut spread through the cabbage", SMOKE, 1)]),
    R("besan-chilla", "Besan chilla", "North", ["1 cup besan", "water", "1 onion", "1 green chilli", "coriander", "salt", "oil"], [
        ("Whisk besan, water, salt and the chopped vegetables.", "smooth batter without lumps", "", 3),
        ("Spread a ladle of batter on a hot oiled pan.", "top surface turned matte with tiny holes", SMOKE, 3),
        ("Flip and cook the other side.", "golden brown spots", SMOKE, 2)]),
    R("vegetable-maggi", "Vegetable maggi", "All India", ["2 packets instant noodles", "1 onion", "1 tomato", "peas", "2 cups water", "oil"], [
        ("Heat oil and fry the onion, tomato and peas.", "vegetables soft", SMOKE, 4),
        ("Add water and the masala sachets.", "water at a rolling boil", BOILOVER, 3),
        ("Add the noodles and stir.", "noodles separated and soft with little water left", BOILOVER, 3)]),
    R("filter-coffee", "Filter coffee", "South", ["coffee powder", "hot water", "1 cup milk", "sugar"], [
        ("Put coffee powder in the filter, pour hot water and wait.", "", "", 10),
        ("Boil the milk.", "milk rising up with froth", BOILOVER, 4),
        ("Mix decoction, sugar and milk.", "even light brown colour", "", 1)]),
    R("sweet-pongal", "Sweet pongal", "South", ["half cup rice", "2 tbsp moong dal", "three quarters cup jaggery", "ghee", "cashews", "cardamom"], [
        ("Cook the rice and dal until very soft.", "", BOILOVER, 20),
        ("Melt the jaggery with a little water.", "jaggery fully dissolved and bubbling", BOILOVER, 4),
        ("Add the syrup to the rice and stir.", "uniform brown mixture thickening", SMOKE, 6),
        ("Add ghee-fried cashews and cardamom.", "glossy and leaving the sides of the pan", SMOKE, 3)]),
]
