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
    R("rava-kesari", "Rava kesari", "South", ["half cup rava", "half cup sugar", "1 and a half cups water", "ghee", "cardamom", "cashews", "raisins", "a few strands of saffron"], [
        ("Fry the cashews and raisins in ghee and set aside.", "cashews golden", SMOKE, 2),
        ("Roast the rava in ghee on low.", "rava slightly off-white, not brown", SMOKE, 5),
        ("Carefully add hot water and stir.", "rava swollen with no water left", SMOKE, 3),
        ("Add sugar, saffron, cardamom, cashews and raisins.", "glossy mass leaving the sides of the pan", SMOKE, 5)]),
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
    R("veg-biryani", "Vegetable biryani", "South", ["1 and a half cups basmati or seeraga samba rice, soaked for 20 minutes", "2 cups mixed vegetables: carrot, beans, peas, potato, cauliflower", "100 g paneer, cubed", "2 onions, sliced", "2 tomatoes", "1 tbsp ginger garlic paste", "a handful of mint and coriander leaves", "quarter cup curd", "1 tbsp biryani masala", "bay leaf, cinnamon, cloves and cardamom", "10 cashews", "1 tbsp raisins", "3 tbsp ghee", "2 and a quarter cups water", "salt"], [
        ("Fry the paneer, cashews and raisins in the ghee. Set them aside.", "paneer and cashews golden in places", SMOKE, 4),
        ("Fry the whole spices and onions in the same ghee. Keep a spoon of the onions for the top.", "onion evenly golden brown", SMOKE, 9),
        ("Add the ginger garlic paste, tomatoes, biryani masala, salt and half of the leaves.", "tomatoes soft, broken down and mushy", SMOKE, 6),
        ("Add the vegetables and curd and stir.", "vegetables evenly coated in the masala", SMOKE, 4),
        ("Add the drained rice and the water. Bring it to a boil.", "water boiling around the rice", BOILOVER, 5),
        ("Cover tightly and cook on the lowest flame.", "", SMOKE, 14),
        ("Turn off the stove and leave it covered.", "", SMOKE, 5),
        ("Loosen the rice gently. Add the paneer, cashews, raisins, onions and the rest of the leaves.", "rice grains separate, with paneer and cashews on top", "", 1)]),
    # Jain: no onion, garlic, ginger, potato or any other root. Keep it so (tests/test_kitchens.py checks it).
    R("sev-tameta", "Sev tameta", "West", ["4 ripe tomatoes, chopped", "1 cup plain thick sev", "2 tbsp oil", "half tsp mustard seeds", "half tsp cumin", "a pinch of hing", "1 green chilli, slit", "half tsp turmeric", "1 tsp chilli powder", "1 tsp coriander powder", "1 tbsp jaggery", "salt", "coriander leaves"], [
        ("Heat the oil and add the mustard seeds. When they pop, add the cumin and hing.", "mustard seeds popped and cumin a shade darker", SMOKE, 2),
        ("Add the green chilli, chopped tomatoes and salt. Stir now and then.", "tomatoes soft, broken down and mushy", SMOKE, 7),
        ("Add the turmeric, chilli powder, coriander powder and jaggery.", "thick paste with oil visible at the edges", SMOKE, 3),
        ("Pour in one cup of water and bring it to a boil.", "gravy boiling steadily", BOILOVER, 3),
        ("Lower the flame and simmer.", "red gravy slightly thick, not watery", BOILOVER, 4),
        ("Turn off the stove. Just before eating, add the sev and coriander leaves.", "sev spread over the gravy", SMOKE, 1)]),
    R("misal-pav", "Misal pav", "West", ["2 cups sprouted moth beans (matki)", "1 onion, chopped", "1 tomato, chopped", "1 tbsp ginger garlic paste", "3 tbsp dry coconut, grated", "1 tbsp misal masala or goda masala", "2 tsp Kashmiri chilli powder", "half tsp turmeric", "half tsp mustard seeds", "4 tbsp oil", "salt", "1 cup farsan", "8 pav", "raw onion, coriander leaves and lemon, to serve"], [
        ("Boil the sprouts with the turmeric, salt and four cups of water.", "water boiling steadily", BOILOVER, 6),
        ("Simmer until a bean presses soft between your fingers.", "", BOILOVER, 12),
        ("Turn off the flame under the sprouts. In another pan heat the oil, pop the mustard seeds and fry the onion.", "onion evenly golden brown", SMOKE, 7),
        ("Add the coconut and ginger garlic paste. Keep stirring.", "coconut light brown", SMOKE, 2),
        ("Add the tomato, misal masala and chilli powder.", "thick red paste with oil visible at the edges", SMOKE, 5),
        ("Pour in the sprouts with their water and boil it.", "thin red gravy with oil floating on top", BOILOVER, 8),
        ("Turn off the stove. Serve in bowls with farsan, onion, coriander, lemon and pav.", "farsan spread over the misal", "", 2)]),
    R("pav-bhaji", "Pav bhaji", "West", ["3 boiled potatoes", "half cup boiled peas", "1 onion", "1 capsicum", "3 tomatoes", "1 tbsp ginger garlic paste", "1 tbsp pav bhaji masala", "1 tsp Kashmiri chilli powder", "4 tbsp butter", "salt", "1 lemon", "coriander leaves", "8 pav"], [
        ("Melt half the butter and fry the finely chopped onion.", "onion soft and light golden", SMOKE, 5),
        ("Add the ginger garlic paste and the finely chopped capsicum.", "capsicum soft and shrunk", SMOKE, 4),
        ("Add the chopped tomatoes, pav bhaji masala, chilli powder and salt.", "tomatoes soft, broken down and mushy", SMOKE, 7),
        ("Add the potatoes, peas and one cup of water. Mash everything in the pan.", "even mash with no large pieces", SMOKE, 6),
        ("Simmer on low. Stir often, so that it does not stick.", "thick red bhaji bubbling slowly", SMOKE, 6),
        ("Turn off the flame under the bhaji and add lemon juice and coriander. Toast the slit pav on a flat pan in the rest of the butter.", "cut sides of the pav golden brown", SMOKE, 3)]),
    R("veg-thukpa", "Vegetable thukpa", "Northeast", ["150 g plain noodles", "1 onion, sliced", "1 tbsp ginger, finely chopped", "1 tbsp garlic, finely chopped", "1 carrot, in thin strips", "1 cup cabbage, shredded", "1 capsicum, in thin strips", "2 tbsp soy sauce", "half tsp black pepper, crushed", "2 spring onions, chopped", "1 green chilli, sliced", "1 lemon", "2 tbsp oil", "5 cups water", "salt"], [
        ("Heat the oil in a deep pot and fry the onion, ginger and garlic.", "onion soft and translucent", SMOKE, 4),
        ("Turn the flame to high. Add the carrot, cabbage and capsicum and keep stirring.", "vegetables glossy and bright", SMOKE, 3),
        ("Carefully pour in the water. Add the soy sauce, black pepper and a little salt, and bring it to a boil.", "broth at a rolling boil", BOILOVER, 7),
        ("Add the noodles and cook until they are soft. Stir, so that they do not stick.", "noodles separated and soft in the broth", BOILOVER, 5),
        ("Turn off the stove. Add the spring onions, green chilli and lemon juice.", "green spring onions spread over the soup", SMOKE, 1)]),
    R("aloo-chaat", "Aloo chaat", "All India", ["4 boiled potatoes, peeled and cubed", "3 tbsp oil", "1 tsp chaat masala", "1 tsp roasted cumin powder", "half tsp chilli powder", "salt", "1 onion, finely chopped", "1 tomato, finely chopped", "2 tbsp green chutney", "2 tbsp tamarind chutney", "half cup curd, whisked", "half cup fine sev", "quarter cup pomegranate seeds"], [
        ("Heat the oil on medium. Gently slide in the potato cubes, which must be dry, or the oil spits. Turn them now and then.", "potato cubes golden brown on most sides", SMOKE, 12),
        ("Turn off the stove. Toss the potatoes with the chaat masala, roasted cumin powder, chilli powder and salt.", "potato cubes evenly coated in spice", SMOKE, 1),
        ("Let the potatoes cool for two minutes. Then mix in the onion and tomato.", "onion and tomato spread among the potatoes", "", 3),
        ("Spoon the green chutney and the tamarind chutney over the top.", "green and brown chutney spread over the potatoes", "", 1),
        ("Pour the curd over it, then scatter the sev and pomegranate. Serve at once, while the sev is crisp.", "sev and red pomegranate seeds on white curd", "", 1)]),
    R("alur-dom", "Alur dom", "East", ["12 small potatoes, boiled and peeled", "3 tomatoes, finely chopped", "1 tsp grated ginger", "2 green chillies, slit", "1 bay leaf", "half tsp cumin", "a pinch of hing", "half tsp turmeric", "1 tsp Kashmiri chilli powder", "1 tsp cumin powder", "1 tsp sugar", "half tsp garam masala", "3 tbsp mustard oil", "salt", "coriander leaves"], [
        ("Heat the mustard oil on medium until it looks thin and pale.", "oil shimmering and moving easily in the pan", SMOKE, 2),
        ("Fry the potatoes, turning them now and then. Set them aside.", "potatoes golden in patches", SMOKE, 6),
        ("Add the bay leaf, cumin and hing to the same oil.", "cumin darkened a shade and sizzling", SMOKE, 1),
        ("Add the tomatoes, ginger, turmeric, chilli powder, cumin powder, sugar and salt.", "thick paste with oil visible at the edges", SMOKE, 8),
        ("Add the potatoes, green chillies, garam masala and one cup of water. Simmer, then add the coriander leaves.", "thick gravy coating the potatoes", SMOKE, 8)]),
    R("cholar-dal", "Cholar dal", "East", ["1 cup chana dal, soaked for one hour", "3 cups water", "2 tbsp coconut, in small pieces", "1 tbsp raisins", "half tsp cumin", "1 bay leaf", "1 dry red chilli", "1 tsp grated ginger", "half tsp turmeric", "2 tsp sugar", "a pinch of garam masala", "2 tbsp ghee", "salt"], [
        ("Boil the drained dal with the water, turmeric and salt. Lift off the froth with a spoon.", "water boiling with most of the froth gone", BOILOVER, 8),
        ("Cover partly and cook on low until a grain presses flat between your fingers. Add hot water if it looks dry.", "", BOILOVER, 35),
        ("Turn off the flame under the dal. In a small pan heat the ghee and fry the coconut pieces and raisins.", "coconut light golden and raisins puffed up", SMOKE, 3),
        ("Add the cumin, bay leaf, red chilli and ginger to the same ghee, then turn off that flame.", "cumin darkened a shade and sizzling", SMOKE, 1),
        ("Carefully pour this into the dal. Add the sugar and garam masala, light the flame again and simmer.", "thick dal bubbling gently, grains still whole", BOILOVER, 5)]),
    R("begun-bhaja", "Begun bhaja", "East", ["1 large brinjal", "half tsp turmeric", "half tsp chilli powder", "half tsp sugar", "salt", "4 tbsp mustard oil"], [
        ("Cut the brinjal into rounds as thick as a finger. Rub in the turmeric, chilli powder, sugar and salt, and leave them.", "slices evenly yellow with spice", "", 10),
        ("Heat the mustard oil on medium until it looks thin and pale.", "oil shimmering and moving easily in the pan", SMOKE, 2),
        ("Lay the slices in one layer. Fry on medium without moving them.", "edges of the slices brown", SMOKE, 5),
        ("Turn each slice and fry the other side.", "slices deep brown on top with no pale patches", SMOKE, 5),
        ("Turn off the stove. Lift the slices out and let the oil drain.", "pan empty of slices", SMOKE, 1)]),
    # The next three can be eaten on a fast (vrat): sendha namak, and no grain, dal, onion, garlic or turmeric.
    R("vrat-aloo", "Vrat wale aloo", "North", ["4 boiled potatoes, broken into pieces", "3 tomatoes, chopped", "2 tbsp ghee or peanut oil", "1 tsp cumin", "2 green chillies, chopped", "half tsp crushed black pepper", "sendha namak", "coriander leaves"], [
        ("Heat the ghee and add the cumin, then the green chillies.", "cumin darkened a shade and sizzling", SMOKE, 2),
        ("Add the tomatoes, black pepper and sendha namak. Stir now and then.", "tomatoes soft, broken down and mushy", SMOKE, 7),
        ("Add the potatoes and one and a half cups of water. Bring it to a boil.", "gravy boiling steadily", BOILOVER, 4),
        ("Mash a few pieces into the gravy and simmer on low.", "thick gravy coating the potatoes", SMOKE, 6),
        ("Turn off the stove and add the coriander leaves.", "green leaves spread over the potatoes", SMOKE, 1)]),
    R("sabudana-khichdi", "Sabudana khichdi", "West", ["1 cup sabudana, soaked for four hours and drained", "half cup roasted peanuts, coarsely crushed", "2 tbsp ghee", "1 tsp cumin", "2 green chillies, chopped", "1 tsp sugar", "sendha namak", "1 lemon", "coriander leaves"], [
        ("Mix the drained sabudana with the crushed peanuts, sugar and sendha namak.", "pearls separate and coated in crushed peanuts", "", 3),
        ("Heat the ghee and add the cumin, then the green chillies.", "cumin darkened a shade and sizzling", SMOKE, 2),
        ("Add the sabudana. Turn it gently on a low flame.", "most pearls turned from white to clear", SMOKE, 6),
        ("Cover and leave it on low.", "", SMOKE, 2),
        ("Turn off the stove. Mix in the lemon juice and coriander leaves.", "pearls clear and separate, not one lump", SMOKE, 1)]),
    R("makhana-kheer", "Makhana kheer", "All India", ["2 cups makhana", "4 cups full cream milk", "quarter cup sugar", "1 tbsp ghee", "8 cashews", "2 cardamoms, crushed", "a few strands of saffron"], [
        ("Fry the cashews in the ghee and set them aside.", "cashews golden", SMOKE, 2),
        ("Roast the makhana in the same ghee on low. Keep stirring.", "makhana light golden in places", SMOKE, 6),
        ("Turn off the flame and take the makhana out. Crush half of it coarsely.", "", SMOKE, 2),
        ("Light the flame again and boil the milk in a heavy pan. Stir it often.", "milk rising and bubbling", BOILOVER, 8),
        ("Add all the makhana and simmer on low. Stir now and then.", "makhana swollen and milk slightly thick", BOILOVER, 12),
        ("Add the sugar, cardamom, saffron and cashews.", "sugar dissolved and kheer creamy", BOILOVER, 4)]),
]
