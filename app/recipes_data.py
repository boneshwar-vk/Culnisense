"""Team-written Indian recipes with visual cues. Safe to publish.

Step tuple: (instruction, what shows it is done, warning sign, minutes).
An empty cue means the camera cannot judge it, so the timer is used.
Hand-check the cues on your own stove before demoing a dish.
"""


# How many people a recipe feeds, as part of a meal.
SERVES = {
    "tea": 2, "masala-chai": 2, "upma": 3, "poha": 3, "omelette": 1, "bhindi-fry": 3, "semiya-payasam": 4, "egg-bhurji": 2, "aloo-gobi": 4,
    "paneer-butter-masala": 3, "paneer-bhurji": 3, "rava-kesari": 4, "cabbage-poriyal": 3, "besan-chilla": 2, "vegetable-maggi": 2, "filter-coffee": 2,
    "sweet-pongal": 4, "sev-tameta": 4, "veg-thukpa": 3, "begun-bhaja": 4, "makhana-kheer": 4, "laban-bun": 2, "lazy-momos": 3, "soya-chunk-masala": 4,
    "palak-paneer": 3}
# The same for a dish that needs something soaked, boiled or fermented before its first step, then how many minutes that takes (a night is 8 hours)
# and what to do. The minutes of the steps do not count it, so the app shows it apart.
BEFORE = {
    "tomato-rice": (3, 40, "First cook 1 cup of rice and let it cool, about 40 minutes."),
    "onion-sambar": (4, 30, "First cook half a cup of toor dal until very soft, about 30 minutes. Soak the tamarind meanwhile."),
    "lemon-rice": (2, 40, "First cook the rice and let it cool, about 40 minutes."),
    "jeera-rice": (3, 20, "First soak the rice for 20 minutes."),
    "plain-dosa": (3, 780, "Use ready batter, or start the day before: soak rice and urad dal for 5 hours, grind them and leave the batter overnight."),
    "aloo-jeera": (3, 45, "First boil 3 potatoes and let them cool, about 45 minutes."),
    "dal-tadka": (3, 30, "First cook three quarters cup of toor dal until soft, about 30 minutes."),
    "vegetable-pulao": (3, 20, "First soak the rice for 20 minutes."),
    "rasam": (4, 30, "First cook a little toor dal until soft, about 30 minutes. Soak the tamarind meanwhile."),
    "khichdi": (3, 30, "First soak the rice and moong dal together for 30 minutes."),
    "chana-masala": (3, 520, "The night before: soak three quarters cup of chickpeas in plenty of water. Then cook them in the pressure cooker until soft, about 40 minutes."),
    "curd-rice": (2, 30, "First cook soft rice, and boil the milk and let it cool, about 30 minutes."),
    "veg-biryani": (4, 30, "First soak the rice for 30 minutes."),
    "misal-pav": (4, 1920, "Use ready sprouts, or start two days before: soak the matki overnight, then keep it in a damp cloth for a day until it sprouts."),
    "pav-bhaji": (4, 30, "First boil 3 potatoes, the cauliflower and the peas until soft, about 30 minutes."),
    "aloo-chaat": (4, 45, "First boil 4 potatoes until just tender and let them cool, about 45 minutes."),
    "alur-dom": (4, 30, "First boil the small potatoes until just done and peel them, about 30 minutes."),
    "cholar-dal": (4, 120, "First soak the chana dal for two hours."),
    "vrat-aloo": (4, 30, "First boil 4 potatoes until soft and peel them, about 30 minutes."),
    "sabudana-khichdi": (3, 300, "The night before, or 5 hours before: rinse the sabudana and soak it in three quarters cup of water."),
    "jhalmuri": (3, 40, "First boil 1 potato and let it cool, about 40 minutes."),
    "peri-peri-aloo-paratha": (2, 45, "First boil 3 potatoes and let them cool, about 45 minutes."),
    "rajma-masala": (4, 480, "The night before: soak the rajma in plenty of water."),
    "moong-dal-chilla": (3, 240, "First soak the moong dal for 4 hours."),
}


def R(rid, name, region, ingredients, steps, diet="vegetarian"):
    serves, ahead, before = BEFORE.get(rid) or (SERVES[rid], 0, "")
    return {"id": rid, "name": name, "region": region, "diet": diet, "serves": serves, "ahead": ahead, "before": before, "ingredients": ingredients,
            "steps": [{"do": d, "look_for": l, "warn_if": w, "minutes": m} for d, l, w, m in steps]}


SMOKE = "heavy smoke or food turning black"
BOILOVER = "liquid rising to the rim and about to spill"

RECIPES = [
    R("tomato-rice", "Tomato rice", "South", ["1 cup rice, cooked and cooled (about 3 cups cooked)", "3 tomatoes", "1 onion", "2 tbsp oil", "1 tsp mustard seeds", "1 tsp urad dal", "1 tsp chana dal", "10 curry leaves", "1 tsp chilli powder", "half tsp turmeric", "1 tsp salt"], [
        ("Heat the oil on medium flame and add the mustard seeds. When they pop, add the urad dal and chana dal and fry until golden.", "mustard seeds popped and dal light golden", SMOKE, 3),
        ("Add the curry leaves and the chopped onion. Stir now and then.", "onion evenly light golden brown", SMOKE, 6),
        ("Add the chopped tomatoes, turmeric, chilli powder and salt. Stir and mash them as they soften.", "tomatoes soft, broken down and mushy", SMOKE, 7),
        ("Cook on low until the oil separates from the masala.", "thick paste with oil visible at the edges", SMOKE, 3),
        ("Add the cooked rice and mix gently on low until it is steaming hot. Turn off the stove.", "rice evenly coated in the red masala, with steam rising", SMOKE, 3)]),
    R("onion-sambar", "Onion sambar", "South", ["half cup toor dal, cooked very soft and mashed", "20 small onions, peeled", "1 tomato", "half tbsp tamarind, soaked in half cup hot water", "1 and a half cups water", "2 tsp sambar powder", "1 tsp salt", "1 tbsp oil", "1 tbsp ghee", "1 tsp mustard seeds", "2 dried red chillies", "10 curry leaves", "a pinch of hing", "quarter tsp turmeric"], [
        ("Heat the oil in a deep pot and fry the peeled onions on medium flame.", "onions glossy and lightly golden", SMOKE, 5),
        ("Add the chopped tomato and cook until soft. Squeeze the tamarind and strain its water into the pot. Add the turmeric, sambar powder, salt and 1 and a half cups water, and bring it to a boil.", "liquid boiling steadily", BOILOVER, 5),
        ("Let it simmer on low until the raw tamarind smell goes and the onions are tender.", "liquid slightly reduced with onions tender", BOILOVER, 8),
        ("Add the mashed dal and stir well. Let it simmer until it just starts to froth, then turn off the stove.", "uniform sambar just starting to froth", BOILOVER, 5),
        ("Heat the ghee in a small pan and add the mustard seeds. When they pop, add the red chillies, curry leaves and hing, turn off the stove and pour it over the sambar.", "mustard seeds and curry leaves floating on top", SMOKE, 2)]),
    R("tea", "Tea", "All India", ["1 cup water", "half cup milk", "2 tsp tea leaves", "2 tsp sugar"], [
        ("Boil the water.", "water at a rolling boil", BOILOVER, 3),
        ("Add tea leaves and sugar.", "water turned deep brown", BOILOVER, 2),
        ("Add milk and watch closely.", "tea rising up with froth", BOILOVER, 3),
        ("Lower the flame, simmer briefly, turn off and strain.", "even light brown colour", BOILOVER, 2)]),
    R("masala-chai", "Masala chai", "All India", ["1 cup water", "1 cup milk", "2 tsp tea leaves", "2 tsp sugar", "1 inch ginger, crushed", "2 cardamoms, crushed"], [
        ("Boil the water with the crushed ginger and cardamom.", "water at a rolling boil", BOILOVER, 4),
        ("Add the tea leaves and sugar.", "water turned deep brown", BOILOVER, 2),
        ("Add the milk and watch closely.", "tea rising up with froth", BOILOVER, 3),
        ("Lower the flame and simmer for two minutes. Turn off the stove, then strain.", "", BOILOVER, 2)]),
    R("lemon-rice", "Lemon rice", "South", ["2 cups cooked rice, freshly made and cooled", "1 lemon", "2 tbsp oil", "quarter cup peanuts", "1 tsp mustard seeds", "1 tsp urad dal", "1 tsp chana dal", "2 green chillies, slit", "10 curry leaves", "half tsp turmeric", "a pinch of hing", "half tsp salt"], [
        ("Heat the oil on medium flame and add the mustard seeds.", "mustard seeds popping", SMOKE, 2),
        ("Lower the flame and fry the peanuts for two minutes. Add the urad dal and chana dal, and when they turn golden add the chillies and curry leaves. Stand back, the leaves splutter.", "peanuts and dal golden", SMOKE, 4),
        ("Turn off the stove and wait one minute, until the oil is no longer very hot. Stir in the turmeric, hing and salt.", "bright yellow oil around the peanuts", SMOKE, 2),
        ("Add the rice and mix gently. Then squeeze the lemon over it and mix once more.", "rice evenly yellow, with peanuts through it", "", 2),
        ("Cover it for five minutes, so that the rice takes in the taste.", "", "", 5)]),
    R("jeera-rice", "Jeera rice", "North", ["1 cup basmati rice, soaked for 20 minutes and drained", "2 cups water", "2 tsp cumin", "2 tbsp ghee", "1 tsp salt"], [
        ("Heat the ghee on a medium flame and add the cumin.", "cumin darkened a shade and sizzling", SMOKE, 1),
        ("Add the drained rice and stir gently for one minute. Add the water and salt and bring it to a boil.", "water boiling around the rice", BOILOVER, 6),
        ("Put the lid on and cook on the lowest flame. Do not stir.", "", BOILOVER, 12),
        ("Turn off the stove. Leave the lid on for five minutes, then loosen the rice with a fork.", "separate fluffy grains with no water left", "", 5)]),
    R("upma", "Rava upma", "South", ["1 cup rava", "2 and a half cups water", "1 onion", "2 tbsp oil", "1 tsp mustard seeds", "1 tsp urad dal", "1 tsp chana dal", "1 tsp grated ginger", "2 green chillies, slit", "10 curry leaves", "1 tsp salt"], [
        ("Dry roast the rava on low, stirring all the time. Pour it onto a plate.", "", SMOKE, 5),
        ("Heat the oil in the same pan and add the mustard seeds. When they pop, add the urad dal and chana dal and fry until golden.", "dal golden", SMOKE, 3),
        ("Add the chopped onion, ginger, chillies and curry leaves.", "onion translucent", SMOKE, 4),
        ("Carefully pour in the water, add the salt and bring it to a boil.", "water at a rolling boil", BOILOVER, 4),
        ("Turn the flame to low. Pour in the rava little by little while stirring, cover for three minutes, then turn off the stove.", "thick upma that holds its shape", SMOKE, 5)]),
    R("poha", "Kanda poha", "West", ["2 cups thick poha", "2 onions, chopped", "3 tbsp peanuts", "half tsp mustard seeds", "2 green chillies, chopped", "8 curry leaves", "half tsp turmeric", "1 tsp sugar", "three quarters tsp salt", "2 tbsp oil", "half a lemon", "coriander leaves"], [
        ("Rinse the poha quickly in a sieve and let it drain. Do not soak it.", "poha soft and fluffy, not mushy", "", 5),
        ("Heat the oil and fry the peanuts on medium. When they are nearly golden, add the mustard seeds.", "peanuts golden and seeds popped", SMOKE, 4),
        ("Add the onions, green chillies and curry leaves; the leaves will spit. When the onions are soft, stir in the turmeric.", "onion soft and translucent", SMOKE, 5),
        ("Add the poha, salt and sugar and mix gently. Cover on low for two minutes. Turn off the stove and mix in the lemon juice and coriander leaves.", "poha evenly yellow and fluffy with green coriander leaves", SMOKE, 4)]),
    R("omelette", "Masala omelette", "All India", ["2 eggs", "half onion, finely chopped", "1 green chilli, finely chopped", "1 tbsp chopped coriander leaves", "a pinch of turmeric", "quarter tsp chilli powder", "quarter tsp salt", "2 tsp oil"], [
        ("Beat the eggs with the onion, green chilli, coriander, turmeric, chilli powder and salt.", "mixture uniform and slightly frothy", "", 3),
        ("Heat the oil on medium and pour in the mixture. Let it set without stirring.", "edges set and lifting", SMOKE, 3),
        ("Flip it gently and cook the other side. Turn off the stove.", "both sides set with golden patches, no runny egg", SMOKE, 2)], diet="egg"),
    R("plain-dosa", "Plain dosa", "South", ["2 cups dosa batter", "2 tbsp oil or ghee"], [
        ("Heat the pan on medium until drops of water sizzle, then wipe it with a little oil. Lower the flame, pour a ladle of batter in the middle and spread it outwards in circles.", "batter spread thin and round", SMOKE, 3),
        ("Turn the flame to medium. Drizzle one teaspoon of oil round the edges and wait.", "edges brown and lifting from the pan", SMOKE, 3),
        ("Fold the dosa and take it off. Make the rest the same way, lowering the flame each time before you pour. Turn off the stove after the last one.", "", SMOKE, 15)]),
    R("aloo-jeera", "Aloo jeera", "North", ["3 boiled potatoes, cooled and cubed", "2 tbsp oil", "2 tsp cumin", "a pinch of hing", "1 tsp ginger, finely chopped", "1 green chilli, chopped", "half tsp turmeric", "half tsp chilli powder", "1 tsp coriander powder", "half tsp amchur", "1 tsp salt", "coriander leaves"], [
        ("Heat the oil on a medium flame and add the cumin. When it sizzles, add the hing, ginger and green chilli.", "cumin darkened a shade and sizzling", SMOKE, 2),
        ("Lower the flame. Add the potatoes, turmeric, chilli powder, coriander powder and salt, and mix gently.", "potatoes evenly coated in yellow spice", SMOKE, 3),
        ("Fry on a low to medium flame, turning now and then. When the edges are crisp, turn off the stove and mix in the amchur and coriander leaves.", "potatoes with golden crisp edges", SMOKE, 8)]),
    R("dal-tadka", "Dal tadka", "North", ["2 cups cooked toor dal, boiled until soft (about three quarters cup dry)", "half cup water", "half tsp turmeric", "1 tsp salt", "2 tbsp ghee", "1 onion, chopped", "1 tomato, chopped", "1 tsp ginger, finely chopped", "half tsp chilli powder", "half tsp cumin", "5 cloves garlic, sliced", "2 dried red chillies", "a pinch of hing"], [
        ("Mix the cooked dal, water, turmeric and salt in a pot and simmer. Then turn off the stove.", "dal gently bubbling and smooth", BOILOVER, 5),
        ("In another pan, heat half the ghee and fry the onion.", "onion golden", SMOKE, 6),
        ("Add the ginger, tomato and chilli powder and cook until soft.", "tomato soft and masala thick", SMOKE, 5),
        ("Mix this masala into the dal. Light the flame under the dal, simmer it gently, then turn off the stove.", "dal gently bubbling with onion and tomato through it", BOILOVER, 4),
        ("In a small pan, heat the rest of the ghee on a low flame. Add the cumin, garlic, red chillies and hing. When the garlic is light golden, turn off the stove.", "garlic light golden", SMOKE, 2),
        ("Pour it over the dal at once, holding the pan away from you because it spits. Cover for two minutes.", "tempering floating on the dal", "", 2)]),
    R("bhindi-fry", "Bhindi fry", "North", ["250 g okra, washed, dried fully and sliced", "3 tbsp oil", "1 onion, sliced", "half tsp turmeric", "half tsp chilli powder", "half tsp coriander powder", "half tsp amchur", "half tsp salt"], [
        ("Heat the oil on a medium flame and add the dry, sliced okra.", "okra spread in the pan and sizzling", SMOKE, 2),
        ("Cook without a lid. Stir only now and then, and do not add salt yet.", "okra darker green, shrunk and no longer sticky", SMOKE, 10),
        ("Add the onion and cook until it is soft.", "onion soft and okra lightly browned", SMOKE, 5),
        ("Lower the flame. Add the turmeric, chilli powder, coriander powder and salt and fry for a minute. Turn off the stove and mix in the amchur.", "okra evenly coated in the spices", SMOKE, 2)]),
    R("semiya-payasam", "Semiya payasam", "South", ["half cup vermicelli", "3 cups milk", "one third cup sugar", "2 tbsp ghee", "10 cashews", "1 tbsp raisins", "quarter tsp cardamom powder"], [
        ("Heat the ghee on low. Fry the cashews until golden and the raisins until they puff, and take them out. Roast the vermicelli in the same ghee.", "vermicelli golden brown", SMOKE, 5),
        ("Add the milk and bring it to a boil on medium flame. Stir often and stay close.", "bubbles all over the milk", BOILOVER, 7),
        ("Turn the flame to low and simmer, stirring so the bottom does not catch.", "vermicelli plump and milk slightly thick", BOILOVER, 8),
        ("Add the sugar and cardamom and cook until the sugar melts. Turn off the stove and add the cashews and raisins.", "payasam creamy with cashews and raisins on top", BOILOVER, 3)]),
    R("vegetable-pulao", "Vegetable pulao", "North", ["1 cup basmati rice, soaked for 20 minutes and drained", "1 cup mixed vegetables: carrot, beans, peas", "2 tbsp oil or ghee", "1 bay leaf", "1 small piece cinnamon", "2 green cardamoms", "3 cloves", "half tsp cumin", "1 onion, sliced", "1 tsp ginger garlic paste", "2 cups water", "1 tsp salt"], [
        ("Heat the oil and add the bay leaf, cinnamon, cardamoms, cloves and cumin. When they sizzle, add the onion and fry it.", "onion golden", SMOKE, 7),
        ("Add the ginger garlic paste and stir for a few seconds. Add the vegetables and fry.", "vegetables glossy and bright", SMOKE, 4),
        ("Add the drained rice and stir gently for one minute. Add the water and salt and bring it to a boil.", "water boiling", BOILOVER, 6),
        ("Put the lid on and cook on the lowest flame. Do not stir.", "", BOILOVER, 12),
        ("Turn off the stove. Leave the lid on for five minutes, then loosen the rice with a fork.", "separate fluffy grains with no water left", "", 5)]),
    R("rasam", "Tomato rasam", "South", ["2 tomatoes, mashed", "half tbsp tamarind, soaked in 1 cup hot water", "1 and a half tsp rasam powder", "1 tsp salt", "2 tbsp cooked toor dal, mashed into 1 and a half cups water", "2 tsp ghee", "half tsp mustard seeds", "half tsp cumin", "10 curry leaves", "a pinch of hing", "coriander leaves"], [
        ("Squeeze the tamarind and strain its water into a pot. Add the mashed tomatoes, rasam powder and salt, and boil on medium flame until the raw smell goes.", "liquid boiling and tomato broken down", BOILOVER, 8),
        ("Lower the flame and add the dal water. Do not let it boil: as soon as froth covers the top, turn off the stove.", "froth forming on top, not yet at a full boil", BOILOVER, 4),
        ("Heat the ghee in a small pan and add the mustard seeds. When they pop, add the cumin, curry leaves and hing, turn off the stove, pour it over the rasam and add coriander leaves.", "mustard seeds and curry leaves floating on top", SMOKE, 2)]),
    R("khichdi", "Moong dal khichdi", "North", ["half cup rice, soaked for 30 minutes with the dal and drained", "half cup moong dal", "4 cups water, and a little extra hot water", "2 tbsp ghee", "half tsp cumin", "a pinch of hing", "quarter tsp turmeric", "1 tsp salt"], [
        ("Heat the ghee on a medium flame and add the cumin and hing.", "cumin darkened a shade and sizzling", SMOKE, 1),
        ("Add the drained rice and dal, turmeric, salt and four cups of water. Bring it to a boil.", "water boiling steadily", BOILOVER, 7),
        ("Cook on a low flame with the lid a little open. Stir every five minutes and add a little hot water if it looks dry.", "", BOILOVER, 25),
        ("When the dal is fully soft, mash lightly and loosen it with hot water if it is thick. Turn off the stove.", "soft porridge with no separate water", SMOKE, 2)]),
    R("egg-bhurji", "Egg bhurji", "All India", ["4 eggs, beaten", "1 onion, chopped", "1 tomato, chopped", "1 green chilli, chopped", "1 tsp ginger garlic paste", "quarter tsp turmeric", "half tsp chilli powder", "half tsp garam masala", "2 tbsp oil", "half tsp salt", "coriander leaves"], [
        ("Heat the oil and fry the onion and chilli. Add the ginger garlic paste for the last minute.", "onion soft and light golden", SMOKE, 6),
        ("Add the tomato, turmeric, chilli powder, garam masala and salt.", "tomato soft and mushy", SMOKE, 4),
        ("Lower the flame, pour in the beaten eggs and keep stirring. When no liquid is left, turn off the stove and add the coriander leaves.", "eggs set into soft curds with no liquid", SMOKE, 3)], diet="egg"),
    R("aloo-gobi", "Aloo gobi", "North", ["2 potatoes, in 2 cm cubes", "1 small cauliflower (about 300 g), in florets, washed and dried", "3 tbsp oil", "1 tsp cumin", "1 tsp ginger, finely chopped", "1 green chilli, chopped", "half tsp turmeric", "half tsp chilli powder", "1 tsp coriander powder", "1 tsp salt", "1 tbsp water", "quarter tsp garam masala", "half tsp amchur", "coriander leaves"], [
        ("Heat the oil on a medium flame and add the cumin.", "cumin darkened a shade and sizzling", SMOKE, 1),
        ("Add the potatoes and fry, turning now and then.", "potato edges lightly golden", SMOKE, 7),
        ("Add the ginger, green chilli, cauliflower, turmeric, chilli powder, coriander powder and salt. Mix well.", "florets evenly coated in yellow spice", SMOKE, 3),
        ("Add the spoon of water, cover and cook on a low flame. Stir gently once or twice.", "", SMOKE, 12),
        ("Take off the lid and let any water dry. When a knife goes in easily, add the garam masala, amchur and coriander leaves and turn off the stove.", "dry florets with light brown spots and no water in the pan", SMOKE, 2)]),
    R("chana-masala", "Chana masala", "North", ["2 cups boiled chickpeas, soaked overnight and boiled until soft (about three quarters cup dry)", "3 tbsp oil", "1 tsp cumin", "1 onion, finely chopped", "1 tbsp ginger garlic paste", "2 tomatoes, finely chopped", "quarter tsp turmeric", "1 tsp chilli powder", "2 tsp chana masala powder", "1 tsp salt", "1 cup water", "half tsp amchur", "coriander leaves"], [
        ("Heat the oil, add the cumin, then fry the chopped onion on a medium flame.", "onion evenly golden brown", SMOKE, 8),
        ("Add the ginger garlic paste and stir for half a minute. Add the tomatoes, turmeric and chilli powder and cook.", "tomatoes soft, broken down and mushy", SMOKE, 7),
        ("Add the chana masala powder and salt and stir for a minute. Add the chickpeas and the water and bring it to a boil.", "liquid boiling steadily", BOILOVER, 5),
        ("Crush a few chickpeas with the spoon and simmer on a low flame. When it is thick, add the amchur and coriander leaves and turn off the stove.", "thick gravy coating the chickpeas", SMOKE, 10)]),
    R("paneer-butter-masala", "Paneer butter masala", "North", ["200 g paneer, cubed", "4 ripe tomatoes, chopped", "1 onion, chopped", "15 cashews", "2 tbsp butter", "1 tbsp oil", "1 tbsp ginger garlic paste", "2 green cardamoms", "1 bay leaf", "1 tsp Kashmiri chilli powder", "half tsp garam masala", "1 tsp kasuri methi, crushed", "1 tsp sugar", "3 tbsp cream", "1 cup water", "1 tsp salt"], [
        ("On medium flame heat the oil and half the butter. Fry the onion, cashews and cardamoms.", "onion soft and light golden", SMOKE, 6),
        ("Add the ginger garlic paste and stir for one minute. Add the tomatoes and salt, cover, and cook until soft.", "tomatoes soft, broken down and mushy", SMOKE, 10),
        ("Turn off the stove. Spread the mixture on a wide plate until it is no longer hot. Keep the paneer in warm water meanwhile. Then blend the mixture with the water until smooth.", "", "", 20),
        ("Light the flame again on low. Melt the rest of the butter with the bay leaf, add the chilli powder and pour in the gravy at once. Add the sugar and simmer, half covered, because it spits.", "thick smooth gravy with butter visible at the edges", SMOKE, 10),
        ("Drain the paneer. Add it with the garam masala and kasuri methi, and simmer on low for three minutes. Stir in the cream and turn off the stove.", "paneer in creamy light orange gravy", SMOKE, 4)]),
    R("paneer-bhurji", "Paneer bhurji", "North", ["200 g paneer, crumbled", "2 tbsp oil", "half tsp cumin", "1 onion, finely chopped", "1 green chilli, chopped", "1 tsp ginger garlic paste", "1 tomato, finely chopped", "quarter tsp turmeric", "half tsp chilli powder", "half tsp salt", "quarter tsp garam masala", "1 tsp kasuri methi", "coriander leaves"], [
        ("Heat the oil, add the cumin, then fry the onion and green chilli on a medium flame.", "onion soft and light golden", SMOKE, 5),
        ("Add the ginger garlic paste and stir for half a minute. Add the tomato, turmeric, chilli powder and salt and cook.", "tomato soft and mushy", SMOKE, 5),
        ("Lower the flame. Add the paneer, garam masala and crushed kasuri methi and stir gently for two minutes. Turn off the stove and add the coriander leaves.", "paneer evenly coloured", SMOKE, 2)]),
    R("curd-rice", "Curd rice", "South", ["1 cup soft cooked rice", "1 cup fresh curd", "quarter cup milk, boiled and cooled", "half tsp salt", "1 tbsp oil", "half tsp mustard seeds", "half tsp urad dal", "1 green chilli, chopped", "10 curry leaves", "a pinch of hing"], [
        ("Let the rice cool until it is only slightly warm, then mash it. Mix in the milk, curd and salt.", "creamy white mixture", "", 4),
        ("Heat the oil in a small pan and add the mustard seeds. When they pop, add the urad dal and fry until golden.", "mustard seeds popped and dal golden", SMOKE, 2),
        ("Add the chilli, curry leaves and hing, and turn off the stove. Pour it over the rice.", "tempering spread on top of the rice", SMOKE, 1)]),
    R("rava-kesari", "Rava kesari", "South", ["half cup rava", "half cup sugar", "1 and a half cups hot water", "4 tbsp ghee", "10 cashews", "1 tbsp raisins", "quarter tsp cardamom powder", "a few strands of saffron"], [
        ("Heat 2 tbsp of the ghee on low. Fry the cashews until golden, add the raisins until they puff, and set both aside.", "cashews golden and raisins puffed", SMOKE, 3),
        ("Roast the rava in the same ghee on low, stirring all the time.", "", SMOKE, 5),
        ("Keep the flame low and pour in the hot water slowly while stirring. Stand back, it splutters. Cover for two minutes.", "rava swollen with no water left", SMOKE, 4),
        ("Add the sugar, saffron, cardamom and the rest of the ghee, and keep stirring. When it leaves the sides, add the cashews and raisins and turn off the stove.", "glossy mass leaving the sides of the pan", SMOKE, 5)]),
    R("cabbage-poriyal", "Cabbage poriyal", "South", ["3 cups cabbage, finely shredded", "1 tbsp oil", "1 tsp mustard seeds", "1 tsp urad dal", "2 green chillies, slit", "10 curry leaves", "half tsp salt", "3 tbsp water", "4 tbsp grated coconut"], [
        ("Heat the oil and add the mustard seeds. When they pop, add the urad dal and fry until golden.", "urad dal golden", SMOKE, 2),
        ("Add the chillies and curry leaves, then the cabbage, salt and 3 tbsp water. Mix well.", "cabbage evenly mixed and starting to wilt", SMOKE, 3),
        ("Cover and cook on low. Stir now and then, and take the lid off at the end if there is water left.", "cabbage soft and translucent, no water in the pan", SMOKE, 7),
        ("Add the coconut, mix and turn off the stove.", "coconut spread through the cabbage", SMOKE, 1)]),
    R("besan-chilla", "Besan chilla", "North", ["1 cup besan", "three quarters cup water", "half tsp ajwain", "quarter tsp turmeric", "half tsp salt", "1 small onion, finely chopped", "1 green chilli, finely chopped", "2 tbsp coriander leaves, chopped", "2 tbsp oil"], [
        ("Mix the besan, ajwain, turmeric and salt. Add the water bit by bit and whisk until you can pour it.", "smooth pourable batter without lumps", "", 4),
        ("Leave the batter for ten minutes. Then mix in the onion, green chilli and coriander leaves.", "chopped onion and green leaves spread through the batter", "", 11),
        ("Heat a little oil in a flat pan on a medium flame. Pour in a ladle of batter, spread it thin and put a few drops of oil round the edge.", "top surface turned matte with tiny holes", SMOKE, 3),
        ("Flip it and cook the other side until it has golden spots. Make the rest the same way, then turn off the stove.", "", SMOKE, 12)]),
    R("vegetable-maggi", "Vegetable maggi", "All India", ["2 packets instant noodles, with their masala sachets", "1 onion, chopped", "1 tomato, chopped", "quarter cup green peas, boiled or thawed", "2 cups water", "1 tbsp oil"], [
        ("Heat the oil and fry the onion until soft. Add the tomato and peas.", "vegetables soft", SMOKE, 5),
        ("Add the water and the masala sachets.", "water at a rolling boil", BOILOVER, 3),
        ("Add the noodles and stir now and then. Turn off the stove.", "noodles separated and soft with little water left", BOILOVER, 3)]),
    R("filter-coffee", "Filter coffee", "South", ["3 tbsp filter coffee powder", "three quarters cup hot water", "1 cup milk", "2 tsp sugar"], [
        ("Put the coffee powder in the top part of the filter and press it lightly. Pour in the hot water, close the lid and wait until the coffee has dripped down.", "", "", 15),
        ("Boil the milk and stay close. Turn off the stove as soon as it rises.", "milk frothing and starting to rise", BOILOVER, 4),
        ("Take two cups. Put 1 tsp sugar and about 3 tbsp of the coffee from the filter in each, then pour in the hot milk. Pour it from cup to cup to make froth.", "even light brown colour", "", 2)]),
    R("sweet-pongal", "Sweet pongal", "South", ["half cup rice", "2 tbsp moong dal", "2 and a half cups water", "three quarters cup jaggery", "quarter cup water for the jaggery", "3 tbsp ghee", "10 cashews", "1 tbsp raisins", "quarter tsp cardamom powder"], [
        ("Dry roast the moong dal in the pressure cooker for two minutes. Add the washed rice and 2 and a half cups water, close it and cook for four whistles. Turn off the stove, open it only when the pressure has dropped by itself, and mash.", "", "", 25),
        ("Melt the jaggery with quarter cup water on low. Do not touch the syrup, it is very hot.", "jaggery fully dissolved and bubbling", BOILOVER, 4),
        ("Strain the syrup into the mashed rice and stir on low. Add 1 tbsp of the ghee.", "thick brown mixture leaving the sides of the pan", SMOKE, 6),
        ("Turn off the flame under the pongal. In a small pan, fry the cashews in the rest of the ghee on low until golden, then add the raisins until they puff. Turn off the stove and mix everything into the pongal with the cardamom.", "glossy pongal with golden cashews and raisins through it", SMOKE, 4)]),
    R("veg-biryani", "Vegetable biryani", "South", ["1 and a half cups aged basmati rice, washed, soaked for 30 minutes and drained", "2 cups mixed vegetables in 2 cm pieces: carrot, beans, peas, potato, cauliflower", "100 g paneer, cubed and patted dry", "2 onions, thinly sliced", "2 tomatoes, chopped", "2 green chillies, slit", "1 tbsp ginger garlic paste", "a handful of mint and coriander leaves", "quarter cup curd, whisked", "1 tbsp biryani masala", "1 bay leaf, 1 small cinnamon stick, 4 cloves, 4 green cardamoms and 1 star anise", "10 cashews", "1 tbsp raisins", "3 tbsp ghee", "2 and three quarter cups water", "1 and a half tsp salt"], [
        ("Heat the ghee on medium and fry the paneer until golden, then the cashews. Add the raisins only for the last half minute. Set everything aside.", "paneer and cashews golden in places, raisins swollen", SMOKE, 5),
        ("In the same ghee fry the whole spices for a few seconds, then the onions. Keep a third of the golden onions for the top.", "onion evenly golden brown", SMOKE, 12),
        ("Stir in the ginger garlic paste for one minute. Add the tomatoes, green chillies, biryani masala, half of the salt and half of the leaves.", "tomatoes soft, broken down and mushy", SMOKE, 7),
        ("Turn the flame to the lowest and stir in the whisked curd. Add the vegetables and stir on medium.", "vegetables evenly coated in the masala", SMOKE, 4),
        ("Spread the drained rice on top and do not stir. Mix the rest of the salt into the water and pour it in gently at the side. Boil on medium, uncovered, until the rice shows at the top.", "rice showing at the top with water bubbling around it", BOILOVER, 7),
        ("Lay the paneer on the rice. Cover tightly and cook on the lowest flame for fifteen minutes. Then push a spoon down the side. If you see water, cover and cook three minutes more.", "", SMOKE, 15),
        ("Turn off the stove. Leave it covered, and do not open the lid.", "", "", 10),
        ("Loosen the rice gently from the side. Add the cashews, raisins, fried onions and the rest of the leaves on top.", "rice grains separate, with paneer and cashews on top", "", 1)]),
    # Jain: no onion, garlic, ginger, potato or any other root. Keep it so (tests/test_kitchens.py checks it).
    R("sev-tameta", "Sev tameta", "West", ["4 ripe tomatoes, 2 finely chopped and 2 cut in large pieces", "1 cup plain thick besan sev, marked Jain on the packet", "2 tbsp oil", "half tsp mustard seeds", "half tsp cumin", "quarter tsp hing", "2 green chillies, slit and dry", "half tsp turmeric powder", "1 tsp chilli powder", "1 tsp coriander powder", "1 tbsp jaggery", "1 cup water", "half tsp salt", "2 tbsp coriander leaves, chopped"], [
        ("Heat the oil on medium and add the mustard seeds. When they pop, add the cumin, hing and green chillies.", "mustard seeds popped and cumin a shade darker", SMOKE, 2),
        ("Add the finely chopped tomatoes and the salt. Stir now and then.", "tomatoes soft, broken down and mushy", SMOKE, 6),
        ("Lower the flame. Stir in the turmeric, chilli powder and coriander powder. Add a spoon of water if they stick.", "thick paste with oil visible at the edges", SMOKE, 2),
        ("Pour in the water, and add the jaggery and the large tomato pieces. Bring it to a boil on medium.", "gravy boiling steadily", BOILOVER, 4),
        ("Lower the flame and simmer. Stir gently, so that the tomato pieces stay whole.", "large tomato pieces soft but still whole in red gravy", BOILOVER, 5),
        ("Turn off the stove. Just before eating, add the sev and coriander leaves.", "sev spread over the gravy", "", 1)]),
    R("misal-pav", "Misal pav", "West", ["2 cups sprouted moth beans (matki)", "1 onion, chopped", "1 tomato, chopped", "8 curry leaves", "1 tbsp ginger garlic paste", "3 tbsp dry coconut, grated", "2 tbsp goda masala or 1 tbsp misal masala", "2 tsp Kashmiri chilli powder", "half tsp turmeric", "half tsp mustard seeds", "4 tbsp oil", "1 and a half tsp salt", "1 cup farsan", "8 pav", "raw onion, coriander leaves and lemon, to serve", "4 cups water"], [
        ("Boil the sprouts with the turmeric, salt and four cups of water.", "water boiling steadily", BOILOVER, 6),
        ("Simmer until a bean presses soft between your fingers but still holds its shape. Let the bean cool before you press it.", "", BOILOVER, 9),
        ("Turn off the flame under the sprouts. In another pan heat the oil, pop the mustard seeds and fry the onion with the curry leaves.", "onion evenly golden brown", SMOKE, 7),
        ("Lower the flame. Add the coconut and ginger garlic paste. Keep stirring.", "coconut light brown", SMOKE, 2),
        ("Add the tomato, goda or misal masala and chilli powder. Stir often.", "thick red paste with oil visible at the edges", SMOKE, 5),
        ("Pour in the sprouts with their water. Bring it to a boil, then simmer so the taste goes into the beans.", "red gravy bubbling, with oil floating on top", BOILOVER, 8),
        ("Turn off the stove. Serve in bowls with farsan, onion, coriander, lemon and pav.", "farsan spread over the misal", "", 2)]),
    R("pav-bhaji", "Pav bhaji", "West", ["3 boiled potatoes, peeled", "1 cup cauliflower, boiled soft", "half cup boiled peas", "2 onions, finely chopped, one of them to serve raw", "1 capsicum, finely chopped", "3 tomatoes, finely chopped", "1 tbsp ginger garlic paste", "2 tbsp pav bhaji masala", "1 and a half tsp Kashmiri chilli powder", "6 tbsp butter", "1 tbsp oil", "1 and a half cups water", "1 tsp salt", "1 lemon", "coriander leaves, chopped", "8 pav"], [
        ("Heat the oil and 2 tablespoons of butter on medium. Fry half of the chopped onion, and keep the other half to serve raw.", "onion soft and light golden", SMOKE, 5),
        ("Add the ginger garlic paste and stir for half a minute. Add the capsicum and cook until it is soft.", "capsicum soft and shrunk", SMOKE, 5),
        ("Add the tomatoes, salt, chilli powder and pav bhaji masala, but keep a pinch of the masala for the pav. Stir and press the tomatoes until they break down.", "tomatoes soft, broken down and mushy", SMOKE, 8),
        ("Add the potatoes, cauliflower, peas and one and a half cups of water. Mash everything in the pan.", "even mash with no large pieces", SMOKE, 6),
        ("Simmer on low and stir often, because thick bhaji sticks and spits. If it gets stiff, add a little hot water.", "thick red bhaji bubbling slowly", SMOKE, 9),
        ("Turn off the flame under the bhaji. Stir in 1 tablespoon of butter, the juice of half the lemon and the coriander.", "glossy red bhaji with green leaves mixed in", SMOKE, 1),
        ("Slit the pav. Heat a flat pan on low. For each batch, melt a little of the butter with a little masala, and toast the pav in it. When all are done, turn off the stove, and serve with the raw onion and pieces of lemon.", "", SMOKE, 9)]),
    R("veg-thukpa", "Vegetable thukpa", "Northeast", ["150 g plain noodles", "1 onion, sliced", "1 tbsp ginger, finely chopped", "1 tbsp garlic, finely chopped", "1 green chilli, chopped", "2 tomatoes, finely chopped", "1 carrot, in thin strips", "1 cup cabbage, shredded", "half cup French beans, thinly sliced", "1 tsp cumin powder", "quarter tsp turmeric", "half tsp crushed black pepper, or timur", "1 tbsp soy sauce", "2 spring onions, chopped", "coriander leaves, chopped", "1 lemon", "2 tbsp oil", "5 cups water, and more to boil the noodles", "1 tsp salt"], [
        ("Heat the oil in a deep pot on medium. Fry the onion, ginger, garlic and green chilli.", "onion soft and translucent", SMOKE, 4),
        ("Add the tomatoes, cumin powder, turmeric and salt. Cook until the tomatoes break down.", "tomatoes soft, broken down and mushy", SMOKE, 5),
        ("Turn the flame to high. Add the carrot, cabbage and beans and keep stirring.", "vegetables glossy and bright", SMOKE, 2),
        ("Carefully pour in 5 cups of water. Add the soy sauce and black pepper, and bring it to a boil.", "golden orange broth boiling around the vegetables", BOILOVER, 6),
        ("Turn off the flame under the soup and cover it. In another pot, boil plenty of water and cook the noodles until they are just soft.", "noodles soft and separate in boiling water", BOILOVER, 13),
        ("Turn off the flame under the noodles. Drain them in the sink, tipping the pot away from you. Add them to the soup, light the flame under it on medium, and heat until it steams.", "noodles in the soup with steam rising", BOILOVER, 3),
        ("Turn off the stove. Add the spring onions, coriander and the juice of half the lemon, and serve at once, before the noodles swell.", "green spring onions spread over the soup", SMOKE, 1)]),
    R("aloo-chaat", "Aloo chaat", "All India", ["4 boiled potatoes, just tender, cooled, peeled and cubed", "4 tbsp oil", "1 tsp chaat masala", "1 tsp roasted cumin powder", "half tsp chilli powder", "half tsp black salt", "1 small onion, finely chopped", "1 green chilli, finely chopped", "2 tbsp coriander leaves, chopped", "2 tbsp green chutney", "2 tbsp tamarind chutney", "1 tbsp lemon juice", "quarter cup fine sev", "quarter cup pomegranate seeds"], [
        ("Pat the potato cubes dry with a cloth, or the oil spits. Heat the oil in a wide pan on medium.", "oil shimmering and moving easily in the pan", SMOKE, 3),
        ("Gently slide in the cubes in one layer. Leave them alone for four minutes, then turn them now and then until they are crisp.", "potato cubes golden brown on most sides", SMOKE, 15),
        ("Turn off the stove. Lift the potatoes into a bowl and leave the extra oil in the pan.", "golden potato cubes in a bowl", SMOKE, 2),
        ("While they are hot, toss them with the chaat masala, roasted cumin powder, chilli powder and black salt.", "potato cubes evenly coated in spice", "", 1),
        ("Add the onion, green chilli, coriander, both chutneys and the lemon juice. Toss gently, so that the cubes stay whole.", "potato cubes shiny with chutney, with onion and green leaves among them", "", 2),
        ("Scatter the sev and pomegranate seeds on top. Serve at once, while the sev is crisp.", "yellow sev and red pomegranate seeds on top", "", 1)]),
    R("alur-dom", "Alur dom", "East", ["12 small potatoes (about 500 g), boiled until just done and peeled", "2 tomatoes, finely chopped", "1 tsp grated ginger", "2 green chillies, slit", "1 bay leaf", "half tsp cumin", "a pinch of hing", "half tsp turmeric", "1 tsp Kashmiri chilli powder", "1 tsp cumin powder", "1 tsp coriander powder", "1 tsp sugar", "half tsp garam masala", "3 tbsp mustard oil", "1 tsp ghee", "1 tsp salt", "coriander leaves", "1 cup water"], [
        ("Heat the mustard oil on medium until it looks thin and pale.", "oil shimmering and moving easily in the pan", SMOKE, 2),
        ("Pat the potatoes dry and fry them, turning them now and then. Set them aside.", "potatoes golden in patches", SMOKE, 6),
        ("Lower the flame. Add the bay leaf, cumin and hing to the same oil.", "cumin darkened a shade and sizzling", SMOKE, 1),
        ("Add the tomatoes, ginger, turmeric, chilli powder, cumin powder, coriander powder, sugar and salt. Cook on medium and stir often.", "thick paste with oil visible at the edges", SMOKE, 8),
        ("Add the potatoes, green chillies and one cup of water. Simmer until the gravy is thick, then stir in the garam masala, ghee and coriander leaves. Turn off the stove.", "thick gravy coating the potatoes", SMOKE, 10)]),
    R("cholar-dal", "Cholar dal", "East", ["1 cup chana dal, soaked for two hours", "4 cups water", "2 tbsp coconut, in small thin pieces", "1 tbsp raisins", "half tsp cumin", "1 bay leaf", "1 dry red chilli", "1 tsp grated ginger", "half tsp turmeric", "2 tsp sugar", "quarter tsp garam masala (cinnamon, clove and cardamom)", "2 tbsp ghee", "1 tsp salt"], [
        ("Boil the drained dal with the water, turmeric and salt. Lift off the froth with a spoon.", "water boiling with most of the froth gone", BOILOVER, 8),
        ("Cover partly and cook on low until a grain presses flat between your fingers. Let the grain cool before you press it. Add hot water if it looks dry.", "", BOILOVER, 35),
        ("Turn off the flame under the dal. In a small pan heat the ghee and fry the coconut pieces. Add the raisins for the last half minute, then lift both out.", "coconut light golden and raisins puffed up", SMOKE, 3),
        ("Add the cumin, bay leaf and red chilli to the same ghee, then the ginger. Stir for a few seconds, then turn off that flame.", "cumin darkened a shade and sizzling", SMOKE, 1),
        ("Carefully pour this into the dal; it may splash. Add the sugar, garam masala, coconut and raisins. Light the flame again, simmer, then turn off the stove.", "thick dal with most grains still whole, coconut and raisins on top", BOILOVER, 5)]),
    R("begun-bhaja", "Begun bhaja", "East", ["1 large brinjal", "half tsp turmeric", "half tsp chilli powder", "1 tsp sugar", "three quarters tsp salt", "4 tbsp mustard oil"], [
        ("Cut the brinjal into rounds about 2 cm thick. Rub in the turmeric, chilli powder, sugar and salt, and leave them.", "", "", 15),
        ("Heat the mustard oil on medium until it looks thin and pale.", "oil shimmering and moving easily in the pan", SMOKE, 2),
        ("Pat the slices dry and lay them in one layer, in two rounds if needed. Fry on medium low without moving them.", "edges of the slices brown", SMOKE, 5),
        ("Turn each slice and fry the other side until the middle feels soft.", "slices deep brown on top with no pale patches", SMOKE, 5),
        ("Lift the slices out and let the oil drain. If some slices are left, fry them the same way on both sides. Then turn off the stove.", "all the slices fried brown and out of the pan", SMOKE, 10)]),
    # The next three can be eaten on a fast (vrat): sendha namak, and no grain, dal, onion, garlic or turmeric.
    R("vrat-aloo", "Vrat wale aloo", "North", ["4 boiled potatoes, broken into pieces", "3 tomatoes, chopped", "2 tbsp ghee or peanut oil", "1 tsp cumin", "1 tsp ginger, finely chopped", "2 green chillies, chopped", "half tsp crushed black pepper", "1 tsp sendha namak", "1 and a half cups hot water", "coriander leaves, if your family eats them on a fast"], [
        ("Heat the ghee and add the cumin, then the ginger and green chillies.", "cumin darkened a shade and sizzling", SMOKE, 2),
        ("Add the tomatoes, black pepper and sendha namak. Stir now and then.", "tomatoes soft, broken down and mushy", SMOKE, 7),
        ("Add the potatoes and the hot water. Bring it to a boil.", "gravy boiling steadily", BOILOVER, 4),
        ("Mash a few pieces into the gravy and simmer on low.", "thick gravy coating the potatoes", SMOKE, 8),
        ("Turn off the stove and add the coriander leaves.", "green leaves spread over the potatoes", "", 1)]),
    R("sabudana-khichdi", "Sabudana khichdi", "West", ["1 cup sabudana, rinsed, soaked for five hours or overnight in three quarters cup water, then drained", "half cup roasted peanuts, coarsely crushed", "2 tbsp ghee", "1 tsp cumin", "2 green chillies, chopped", "1 tsp sugar", "half tsp sendha namak", "half a lemon", "coriander leaves, if your fast allows them"], [
        ("Press one pearl: it should squash flat with no hard middle. Then mix the drained sabudana with the crushed peanuts, sugar and sendha namak.", "pearls separate and coated in crushed peanuts", "", 3),
        ("Heat the ghee and add the cumin, then the green chillies.", "cumin darkened a shade and sizzling", SMOKE, 2),
        ("Add the sabudana. Turn it gently on a low flame, and not too often.", "most pearls turned from white to clear", SMOKE, 6),
        ("Cover and leave it on low.", "", SMOKE, 2),
        ("Turn off the stove. Mix in the lemon juice and coriander leaves.", "pearls clear and separate, not one lump", SMOKE, 1)]),
    R("makhana-kheer", "Makhana kheer", "All India", ["2 cups makhana", "4 cups full cream milk", "quarter cup sugar", "1 tbsp ghee", "8 cashews", "2 cardamoms, crushed", "a few strands of saffron"], [
        ("Fry the cashews in the ghee on low and set them aside.", "cashews golden", SMOKE, 2),
        ("Roast the makhana in the same ghee on low. Keep stirring.", "makhana light golden in places", SMOKE, 8),
        ("Turn off the flame and take the makhana out. Let it cool a little, then crush half of it coarsely.", "", SMOKE, 2),
        ("Light the flame again and boil the milk in a heavy pan. Stir it often.", "milk rising and bubbling", BOILOVER, 8),
        ("Add all the makhana and simmer on low. Stir now and then.", "makhana swollen and milk slightly thick", BOILOVER, 12),
        ("Add the sugar, cardamom, saffron and cashews and simmer for a few minutes. Turn off the stove while it is still a little thin; it thickens as it cools.", "creamy kheer with soft makhana and cashews in it", BOILOVER, 4)]),
    R("laban-bun", "Laban bun", "All India", ["2 soft round buns", "2 big scoops vanilla ice cream", "quarter cup fresh cream, cold", "2 tbsp condensed milk", "a pinch of cardamom powder", "1 tbsp butter", "1 tbsp pistachios, chopped"], [
        ("Put the scoops of ice cream on a cold plate and back into the freezer until they are very hard.", "", "", 20),
        ("Stir the cream, condensed milk and cardamom in a cup. Keep it in the fridge.", "smooth white cream without lumps", "", 2),
        ("Cut each bun open from one side, but leave the back joined. Close it again. Melt the butter in a pan on low and toast the top and the bottom.", "buns golden brown and shiny with butter", SMOKE, 4),
        ("Turn off the stove. Open each bun, put a hard scoop of ice cream inside and press it shut lightly.", "white ice cream inside the golden buns", "", 1),
        ("Pour the sweet cream over the buns and scatter the pistachios. Eat at once, while the bun is warm and the ice cream is cold.", "white cream and green pistachios on the buns", "", 1)]),
    R("lazy-momos", "Lazy momos", "All India", ["150 g paneer, grated", "1 cup cabbage, very finely chopped", "1 carrot, finely grated", "2 spring onions, finely chopped", "4 cloves garlic, finely chopped", "1 tsp grated ginger", "1 green chilli, finely chopped", "1 tsp soy sauce", "half tsp crushed black pepper", "three quarters tsp salt", "2 tbsp corn flour", "three quarters cup rice flour", "2 tbsp oil", "2 tomatoes", "4 dried red chillies", "1 tsp vinegar", "half tsp sugar", "2 cups water, and more for the steamer"], [
        ("For the chutney, boil the whole tomatoes and red chillies in 2 cups of water.", "tomato skins split and curling", BOILOVER, 9),
        ("Turn off the stove. Lift the tomatoes and chillies out of the water and leave them on a plate to cool.", "tomatoes and chillies out of the water, on a plate", "", 2),
        ("Light the flame under a wide pan on high. Fry the ginger, green chilli and half of the garlic in 1 tbsp of the oil, then the cabbage and carrot. Keep stirring.", "cabbage and carrot shrunk a little, with no water in the pan", SMOKE, 4),
        ("Turn off the stove. Spread the vegetables on a plate until they are cool, or the balls will not hold.", "", "", 8),
        ("Blend the cooled tomatoes and chillies with the rest of the garlic, the vinegar, the sugar and quarter tsp of the salt.", "smooth red chutney", "", 3),
        ("Mix the vegetables with the paneer, spring onions, soy sauce, black pepper, corn flour and the rest of the salt. Press the mixture into 16 small balls. If they crumble, add a spoon of the rice flour.", "small round balls that hold together", "", 8),
        ("Roll a ball in the rice flour, dip it quickly in a bowl of water, and roll it in the flour again. Do this three times with each ball.", "balls covered in white flour all round", "", 8),
        ("Pour two fingers of water into a steamer, or an idli cooker without its whistle. Light the flame and boil it. Rub the rest of the oil on the plates.", "steam rising from the pot", BOILOVER, 5),
        ("Put the balls on the oiled plates so that they do not touch. Cover and steam on medium.", "", "", 8),
        ("Turn off the stove. Open the lid away from your face, the steam burns. If you still see dry white flour, light the flame and steam for three minutes more. Serve with the red chutney.", "shiny, slightly see-through balls with no dry white flour", "", 2)]),
    R("jhalmuri", "Jhalmuri", "East", ["4 cups puffed rice", "1 boiled potato, cooled, peeled and cut in small cubes", "1 small onion, finely chopped", "1 small tomato, finely chopped, without its wet middle", "quarter cup cucumber, finely chopped", "2 green chillies, finely chopped", "2 tbsp coriander leaves, chopped", "quarter cup roasted peanuts", "quarter cup fine sev", "2 tbsp fresh coconut, in thin slices", "1 tbsp mustard oil", "1 tsp lemon juice", "half tsp roasted cumin powder", "half tsp chaat masala", "quarter tsp chilli powder", "half tsp black salt"], [
        ("Warm the puffed rice in a dry pan on low and keep stirring. It is ready when a cooled grain breaks with a crack. Then turn off the stove.", "", SMOKE, 4),
        ("Tip the puffed rice onto a plate and let it cool.", "white puffed rice spread on a plate", "", 3),
        ("In a very big bowl mix the potato, onion, tomato, cucumber, green chillies and coriander with the cumin powder, chaat masala, chilli powder and black salt.", "vegetables evenly coated in the spices", "", 2),
        ("Add the mustard oil and lemon juice and toss. Then add the puffed rice and peanuts and toss fast with a dry spoon.", "puffed rice light yellow, with vegetables and peanuts all through it", "", 1),
        ("Fill it into bowls or cones of clean plain paper, not newspaper. Put the sev and coconut slices on top, and eat it at once, before it goes soft.", "yellow sev and white coconut slices on top", "", 1)]),
    R("peri-peri-aloo-paratha", "Peri peri aloo paratha", "North", ["1 and a half cups atta, and a little more to dust", "half cup water, and a little more if needed", "3 boiled potatoes, cooled, peeled and grated", "2 tsp peri peri masala", "half tsp roasted cumin powder", "half tsp amchur", "2 tbsp coriander leaves, finely chopped", "half tsp salt", "3 tbsp ghee", "1 cup curd, to serve"], [
        ("Mix the atta with half of the salt and 1 tsp of the ghee. Add the water bit by bit and knead for five minutes to a soft dough.", "smooth soft ball of dough with no dry flour", "", 8),
        ("Cover the dough. Mix the potatoes with the peri peri masala, cumin powder, amchur, coriander and the rest of the salt. Taste it, some peri peri packets are already salty.", "even orange potato filling with green leaves and no lumps", "", 5),
        ("Leave the covered dough to rest.", "", "", 15),
        ("Make four balls of dough and four of filling. Roll a ball of dough to the size of your palm, put the filling in the middle, pull the edge up all round and pinch it shut.", "closed ball of dough with no filling showing", "", 4),
        ("Press it flat, dust it with atta and roll it gently from the middle to the size of a small plate. If it tears, put dry atta on the tear.", "round flat paratha with no filling coming out", "", 3),
        ("Heat the pan on medium until drops of water sizzle. Lay the paratha in and wait for small bubbles, then turn it.", "light brown spots on the side facing up", SMOKE, 3),
        ("Spread a teaspoon of ghee on it, turn it, and spread ghee on the other side. Press the edges down with a flat spoon.", "both sides golden with dark brown spots, no pale dough", SMOKE, 3),
        ("Make the other three the same way, and keep the flame low while you roll. Turn off the stove after the last one, and serve hot with the curd.", "", SMOKE, 20)]),
    # Red kidney beans are poisonous when half raw. Keep the soaking, the fresh water and the 20 minutes under pressure.
    R("rajma-masala", "Rajma masala", "North", ["1 cup rajma, soaked in plenty of water overnight, drained and rinsed", "3 cups water, fresh, not the water from the soaking", "3 tbsp oil", "1 tsp cumin", "1 bay leaf", "2 onions, finely chopped", "1 tbsp ginger garlic paste", "3 tomatoes, finely chopped", "half tsp turmeric", "1 tsp Kashmiri chilli powder", "2 tsp coriander powder", "1 and a half tsp salt", "half tsp garam masala", "1 tsp kasuri methi, crushed", "coriander leaves"], [
        ("Put the rinsed rajma, 3 cups of fresh water and half of the salt in the pressure cooker. It must not be more than half full. Close it and cook on high until the first whistle.", "", "", 10),
        ("Turn the flame to low and cook for twenty minutes.", "", "", 20),
        ("Turn off the stove. Do not open the cooker until the pressure has dropped by itself.", "", "", 12),
        ("Open the lid away from your face. Cool one bean and press it: it must squash flat, with no hard middle. If it is hard, close the lid and cook ten minutes more under pressure. Never eat rajma that is still hard.", "", "", 2),
        ("Light the flame under a wide pan on medium. Heat the oil and add the cumin and bay leaf, then fry the onions.", "onion evenly golden brown", SMOKE, 10),
        ("Add the ginger garlic paste and stir for one minute. Add the tomatoes, turmeric, chilli powder, coriander powder and the rest of the salt. Stir often.", "thick paste with oil visible at the edges", SMOKE, 9),
        ("Pour in the rajma with its water and bring it to a boil.", "gravy boiling steadily around the beans", BOILOVER, 4),
        ("Crush a few beans against the side of the pan and simmer on low. Stir now and then, and add a little hot water if it gets too thick.", "thick red brown gravy coating the beans", BOILOVER, 15),
        ("Stir in the garam masala and kasuri methi. Turn off the stove and add the coriander leaves.", "rajma in thick gravy with green leaves on top", SMOKE, 1)]),
    R("soya-chunk-masala", "Soya chunk masala", "All India", ["2 cups soya chunks", "5 cups water", "3 tbsp oil", "1 tsp cumin", "2 onions, finely chopped", "1 tbsp ginger garlic paste", "2 tomatoes, finely chopped", "half tsp turmeric", "1 tsp Kashmiri chilli powder", "2 tsp coriander powder", "1 and a quarter tsp salt", "half cup curd, whisked", "half tsp garam masala", "1 tsp kasuri methi, crushed", "coriander leaves"], [
        ("Boil 4 cups of the water with quarter tsp of the salt.", "water at a rolling boil", BOILOVER, 6),
        ("Add the soya chunks and boil them until they are soft.", "chunks swollen to about double their size", BOILOVER, 5),
        ("Turn off the stove. Drain the chunks in the sink and cover them with cold water. When they are cool, squeeze the water out of them in handfuls. The middle stays hot for long, so be careful.", "squeezed chunks with no water dripping", "", 7),
        ("Light the flame under a wide pan on medium. Heat the oil and add the cumin, then fry the onions.", "onion evenly golden brown", SMOKE, 10),
        ("Add the ginger garlic paste and stir for one minute. Add the tomatoes, turmeric, chilli powder, coriander powder and the rest of the salt. Stir often.", "thick paste with oil visible at the edges", SMOKE, 8),
        ("Turn the flame to the lowest. Add the curd a spoon at a time and keep stirring, or it splits.", "smooth light red masala without white lumps", SMOKE, 3),
        ("Add the chunks and the last cup of water. Cover and simmer on low, and stir now and then, so that the chunks drink the gravy.", "thick masala coating the chunks, no thin water left", SMOKE, 12),
        ("Stir in the garam masala and kasuri methi. Turn off the stove and add the coriander leaves.", "brown red chunks with green leaves on top", SMOKE, 1)]),
    R("moong-dal-chilla", "Moong dal chilla with paneer", "North", ["1 cup moong dal, rinsed, soaked for 4 hours and drained", "half cup water, and a little more if needed", "1 inch ginger", "1 green chilli", "a pinch of hing", "quarter tsp turmeric", "three quarters tsp salt", "150 g paneer, crumbled", "1 small onion, finely chopped", "1 small tomato, finely chopped, without its wet middle", "2 tbsp coriander leaves, chopped", "half tsp chaat masala", "2 tbsp oil"], [
        ("Grind the drained dal with the ginger, green chilli and water until smooth. Stir in the turmeric, hing and salt.", "smooth yellow batter that you can pour, without grains", "", 5),
        ("In a bowl mix the paneer, onion, tomato, coriander and chaat masala.", "crumbled paneer with onion, tomato and green leaves through it", "", 4),
        ("Heat the pan on medium until drops of water sizzle, then wipe it with a little oil. Lower the flame, pour a ladle of batter in the middle and spread it outwards in circles.", "batter spread thin and round", SMOKE, 3),
        ("Turn the flame to medium. Drizzle half a teaspoon of oil round the edge and wait.", "top dry, edges golden and lifting from the pan", SMOKE, 3),
        ("Turn it and cook the other side for one minute, then turn it back. Put three spoons of the paneer on one half, fold it and press lightly.", "folded chilla with golden brown spots", SMOKE, 2),
        ("Make the rest the same way, about six in all, and lower the flame each time before you pour. Turn off the stove after the last one.", "", SMOKE, 23)]),
    R("palak-paneer", "Palak paneer", "North", ["250 g spinach, thick stems removed, washed three times", "200 g paneer, cubed", "5 and a quarter cups water, and a big bowl of very cold water", "2 tbsp oil", "half tsp cumin", "1 onion, finely chopped", "4 cloves garlic, finely chopped", "1 inch ginger", "1 green chilli", "1 tomato, finely chopped", "three quarters tsp salt", "half tsp garam masala", "1 tsp kasuri methi, crushed", "2 tbsp cream"], [
        ("Boil 5 cups of water in a deep pot.", "water at a rolling boil", BOILOVER, 7),
        ("Push the spinach under the water and boil it without a lid.", "leaves collapsed and bright dark green", BOILOVER, 2),
        ("Turn off the stove. Lift the leaves into the bowl of cold water, so that they stay green. Drain them, and blend them with the ginger and green chilli. No water is needed.", "smooth bright green paste", "", 6),
        ("Light the flame under a wide pan on medium. Heat the oil and add the cumin, then fry the onion and garlic.", "onion soft and light golden", SMOKE, 7),
        ("Add the tomato and salt. Stir and press it as it softens.", "tomato soft and mushy", SMOKE, 5),
        ("Lower the flame and add the spinach paste and quarter cup water. Stand back, it spits. Stir now and then.", "thick green gravy bubbling slowly", SMOKE, 5),
        ("Add the paneer, garam masala and kasuri methi and simmer gently for three minutes. Stir in the cream and turn off the stove.", "white paneer cubes in thick green gravy", SMOKE, 4)]),
]


# What goes into the pan (or the bowl) in each step, one part for each step. The words are ids of FOODS in foods.py, where their names and looks are.
# The line of the ingredient is found by the food in it; "@3" says which line when two could be meant or it has another name there.
# What is only shown, taken out, or served beside the dish is not here.
ADDS = {
    "tomato-rice": "oil mustard uraddal chanadal | curry onion | tomato turmeric chilli salt | | rice",
    "onion-sambar": "oil smallonion@1 | tomato tamarind turmeric sambarpowder salt water | | toordal | ghee mustard redchilli curry hing",
    "tea": "water | tea sugar | milk |",
    "masala-chai": "water ginger cardamom | tea sugar | milk |",
    "lemon-rice": "oil mustard | peanut uraddal chanadal greenchilli curry | turmeric hing salt | rice lemon |",
    "jeera-rice": "ghee cumin | rice water salt | |",
    "upma": "rava | oil mustard uraddal chanadal | onion ginger greenchilli curry | water salt | rava",
    "poha": "| oil peanut mustard | onion greenchilli curry turmeric | poha salt sugar lemon leaves",
    "omelette": "egg onion greenchilli leaves turmeric chilli salt | oil egg |",
    "plain-dosa": "oil batter | oil |",
    "aloo-jeera": "oil cumin hing ginger greenchilli | potato turmeric chilli coriander salt | amchur leaves",
    "dal-tadka": "toordal water turmeric salt | ghee onion | ginger tomato chilli | | ghee cumin garlic redchilli hing |",
    "bhindi-fry": "oil okra | | onion | turmeric chilli coriander salt amchur",
    "semiya-payasam": "ghee cashew raisin vermicelli | milk | | sugar cardamompowder cashew raisin",
    "vegetable-pulao": "oil bay cinnamon cardamom clove cumin onion | paste vegetables | rice water salt | |",
    "rasam": "tamarind tomato rasampowder salt | toordal | ghee mustard cumin curry hing leaves",
    "khichdi": "ghee cumin hing | rice moongdal turmeric salt water | |",
    "egg-bhurji": "oil onion greenchilli paste | tomato turmeric chilli garam salt | egg leaves",
    "aloo-gobi": "oil cumin | potato | ginger greenchilli cauliflower turmeric chilli coriander salt | water | garam amchur leaves",
    "chana-masala": "oil cumin onion | paste tomato turmeric chilli | chanamasala salt chickpeas water | amchur leaves",
    "paneer-butter-masala": "oil butter onion cashew cardamom | paste tomato salt | water | butter bay kashmiri sugar | paneer garam methi cream",
    "paneer-bhurji": "oil cumin onion greenchilli | paste tomato turmeric chilli salt | paneer garam methi leaves",
    "curd-rice": "rice milk curd salt | oil mustard uraddal | greenchilli curry hing",
    "rava-kesari": "ghee cashew raisin | rava | water | sugar saffron cardamompowder ghee cashew raisin",
    "cabbage-poriyal": "oil mustard uraddal | greenchilli curry cabbage salt water | | coconut",
    "besan-chilla": "besan ajwain turmeric salt water | onion greenchilli leaves | oil |",
    "vegetable-maggi": "oil onion tomato peas | water noodlemasala@0 | maggi",
    "filter-coffee": "coffee water | milk | sugar milk",
    "sweet-pongal": "moongdal rice water@2 | jaggery water@4 | ghee | cashew ghee raisin cardamompowder",
    "veg-biryani": "ghee paneer cashew raisin | wholespices@10 onion | paste tomato greenchilli biryanimasala salt mint | curd vegetables | rice salt water | paneer | | cashew raisin onion mint",
    "sev-tameta": "oil mustard cumin hing greenchilli | tomato salt | turmeric chilli coriander | water jaggery tomato | | sev leaves",
    "misal-pav": "mothbeans turmeric salt water | | oil mustard onion@1 curry | drycoconut paste | tomato godamasala kashmiri | mothbeans | farsan onion@14 leaves lemon",
    "pav-bhaji": "oil butter onion | paste capsicum | tomato salt kashmiri pavbhajimasala | potato cauliflower peas water | | butter lemon leaves | butter pavbhajimasala pav",
    "veg-thukpa": "oil onion ginger garlic greenchilli | tomato cuminpowder turmeric salt | carrot cabbage beans | water soysauce pepper | water noodles | noodles | springonion leaves lemon",
    "aloo-chaat": "oil | potato | | chaatmasala cuminpowder chilli saltblack | onion greenchilli leaves greenchutney tamarindchutney lemon | sev pomegranate",
    "alur-dom": "mustardoil | potato | bay cumin hing | tomato ginger turmeric kashmiri cuminpowder coriander sugar salt | potato greenchilli water garam ghee leaves",
    "cholar-dal": "chanadal water turmeric salt | | ghee coconut raisin | cumin bay redchilli ginger | sugar garam coconut raisin",
    "begun-bhaja": "brinjal turmeric chilli sugar salt | mustardoil | brinjal | |",
    "vrat-aloo": "ghee cumin ginger greenchilli | tomato pepper saltrock | potato water | | leaves",
    "sabudana-khichdi": "sabudana peanut sugar saltrock | ghee cumin greenchilli | sabudana | | lemon leaves",
    "makhana-kheer": "ghee cashew | makhana | | milk | makhana | sugar cardamom saffron cashew",
    "laban-bun": "| cream condensed cardamompowder | butter bun | icecream | cream pistachio",
    "lazy-momos": "tomato redchilli water | | ginger greenchilli garlic oil cabbage carrot | | tomato redchilli garlic vinegar sugar salt"
                  " | paneer springonion soysauce pepper cornflour salt | riceflour | water oil | |",
    "jhalmuri": "puffedrice | | potato onion tomato cucumber greenchilli leaves cuminpowder chaatmasala chilli saltblack | mustardoil lemon puffedrice peanut | sev coconut",
    "peri-peri-aloo-paratha": "atta salt ghee water | potato periperi cuminpowder amchur leaves salt | | | | | ghee |",
    "rajma-masala": "rajma water salt | | | | oil cumin bay onion | paste tomato turmeric kashmiri coriander salt | rajma | | garam methi leaves",
    "soya-chunk-masala": "water salt | soya | | oil cumin onion | paste tomato turmeric kashmiri coriander salt | curd | soya water | garam methi leaves",
    "moong-dal-chilla": "moongdal ginger greenchilli water turmeric hing salt | paneer onion tomato leaves chaatmasala | oil | oil | paneer |",
    "palak-paneer": "water | spinach | ginger greenchilli | oil cumin onion garlic | tomato salt | spinachpaste@0 water | paneer garam methi cream",
}
