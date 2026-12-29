// The kitchen stock: what is in the house, how much is left, until when it is good, and what each cooked dish took.
// Kept only in this browser, like Records. If the browser refuses to store it, it stays in memory until the page is closed.
const Stock = (() => {
  const CATS = ['masala', 'dals', 'grains', 'dairy', 'vegetables', 'fruits', 'oils', 'dryfruits', 'more'].map(key => ({ key }));
  const FRESH = ['vegetables', 'fruits', 'dairy'];
  const KEY = 'culnisense-stock', DAY = 864e5, ITEMS = 400, PACKS = 24, USES = 80, COOKED = 60;

  // What a kitchen knows about each product. tests/test_inventory.py reads this list too, so each line stays plain JSON:
  // name, category, unit, used in a week by a family of four, usual pack (both in that unit), grams for a recipe line that
  // gives no amount, {grams of 1 cup / 1 tsp / 1 piece as it is sold (pc) / 1 piece as a recipe counts it (each) /
  // 1 bunch, for what is sold in bunches: then pc is the same / 1 ml (d),
  // keep: days it usually stays good, open: days once opened, cooked: how much it grows when cooked, pack: grams in one
  // packet, or: what a cook takes instead}, other names. These are kitchen averages; a real spoon or onion differs by a fifth or so.
  const PRODUCTS = [
    ["Turmeric powder", "masala", "g", 25, 200, 1.5, {"tsp": 3, "keep": 365}, "turmeric, haldi, haldi powder, manjal, manjal powder, arishina, pasupu"],
    ["Red chilli powder", "masala", "g", 35, 200, 2.7, {"tsp": 2.7, "keep": 270, "or": ["Kashmiri chilli powder"]}, "chilli powder, red chilli powder, lal mirch, lal mirchi, mirchi, mirch, mirchi powder, mirch powder, lal mirch powder, lal mirchi powder, milagai podi, chilli pepper powder"],
    ["Kashmiri chilli powder", "masala", "g", 12, 100, 2.7, {"tsp": 2.7, "keep": 270, "or": ["Red chilli powder"]}, "kashmiri chilli, kashmiri red chilli, kashmiri red chilli powder, kashmiri mirch, kashmiri lal mirch, kashmiri mirch powder, kashmiri lal mirch powder"],
    ["Coriander powder", "masala", "g", 35, 200, 4, {"tsp": 2, "keep": 270}, "dhania, dhania powder, dhaniya, dhaniya powder, malli podi, ground coriander, dhana powder"],
    ["Coriander seeds", "masala", "g", 12, 200, 3, {"tsp": 1.8, "keep": 365}, "coriander seed, whole coriander, dhania seeds, sabut dhania, whole dhania"],
    ["Cumin seeds", "masala", "g", 25, 100, 2, {"tsp": 2.1, "keep": 365}, "cumin, jeera, jira, zeera, cumin seed, jeera seeds, jeera whole, whole cumin, jeeragam, jeerige"],
    ["Cumin powder", "masala", "g", 10, 100, 2.4, {"tsp": 2.4, "keep": 270, "or": ["Cumin seeds"]}, "jeera powder, ground cumin, roasted cumin powder, bhuna jeera"],
    ["Mustard seeds", "masala", "g", 25, 100, 3.3, {"tsp": 3.3, "keep": 365}, "mustard, rai, sarson, sarso, mustard seed, black mustard, kadugu, sasive"],
    ["Garam masala", "masala", "g", 12, 100, 2, {"tsp": 2.2, "keep": 270}, "garam masala powder"],
    ["Sambar powder", "masala", "g", 25, 200, 6, {"tsp": 2.5, "keep": 270}, "sambar masala, sambhar powder, sambhar masala, sambar podi"],
    ["Rasam powder", "masala", "g", 15, 100, 5, {"tsp": 2.5, "keep": 270}, "rasam masala, rasam podi"],
    ["Chana masala powder", "masala", "g", 8, 100, 6, {"tsp": 2.5, "keep": 270}, "chana masala, chole masala, chole masala powder"],
    ["Biryani masala", "masala", "g", 6, 50, 7, {"tsp": 2.4, "keep": 270}, "biryani masala powder, biriyani masala, pulao masala"],
    ["Pav bhaji masala", "masala", "g", 6, 100, 7, {"tsp": 2.4, "keep": 270}, "pav bhaji masala powder"],
    ["Goda masala", "masala", "g", 6, 100, 7, {"tsp": 2.4, "keep": 270, "or": ["Misal masala"]}, "kala masala, maharashtrian masala"],
    ["Misal masala", "masala", "g", 5, 100, 7, {"tsp": 2.4, "keep": 270, "or": ["Goda masala"]}, "misal pav masala"],
    ["Chaat masala", "masala", "g", 6, 100, 2, {"tsp": 2.5, "keep": 270}, "chat masala"],
    ["Kitchen king masala", "masala", "g", 8, 100, 4, {"tsp": 2.4, "keep": 270}, "kitchen king, sabzi masala"],
    ["Peri peri masala", "masala", "g", 3, 100, 5, {"tsp": 2.5, "keep": 270}, "peri peri, piri piri, piri piri masala, peri peri seasoning, peri peri powder"],
    ["Black pepper", "masala", "g", 8, 100, 1.5, {"tsp": 2.4, "each": 0.05, "keep": 540}, "pepper, peppercorns, black peppercorns, kali mirch, black pepper powder, pepper powder, milagu, kali mirch powder"],
    ["Hing", "masala", "g", 2, 50, 0.2, {"tsp": 2.5, "keep": 540}, "asafoetida, asafetida, hing powder, perungayam, ingu, compounded asafoetida, bandhani hing"],
    ["Cardamom", "masala", "g", 4, 50, 0.6, {"tsp": 2, "each": 0.2, "pc": 0.2, "keep": 365}, "green cardamom, elaichi, choti elaichi, cardamom pods, cardamom powder, elaichi powder, elakkai, elakki"],
    ["Cloves", "masala", "g", 3, 50, 0.4, {"tsp": 2.1, "each": 0.1, "pc": 0.1, "keep": 540}, "clove, laung, lavang, whole cloves, kirambu"],
    ["Cinnamon", "masala", "g", 4, 50, 1.5, {"tsp": 2.6, "each": 2.5, "pc": 2.5, "keep": 540}, "dalchini, cinnamon stick, cinnamon bark, cinnamon powder, pattai"],
    ["Bay leaves", "masala", "g", 2, 25, 0.3, {"tsp": 0.5, "each": 0.3, "pc": 0.3, "keep": 365}, "bay leaf, tej patta, tejpatta, tez patta"],
    ["Star anise", "masala", "g", 1, 25, 1, {"tsp": 2, "each": 1, "pc": 1, "keep": 540}, "chakra phool, anasi poo"],
    ["Dry red chillies", "masala", "g", 12, 100, 2, {"tsp": 1.8, "each": 0.8, "pc": 0.8, "keep": 365}, "dry red chilli, dried red chilli, red chilli, whole red chilli, sabut lal mirch, dry chilli, dried chilli, red chilli flakes, chilli flakes, byadgi chilli, guntur chilli"],
    ["Fenugreek seeds", "masala", "g", 6, 100, 1.5, {"tsp": 3.7, "keep": 365}, "fenugreek seed, methi seeds, methi dana, vendhayam, menthe"],
    ["Fennel seeds", "masala", "g", 8, 100, 2, {"tsp": 2, "keep": 365}, "fennel, saunf, sombu, fennel seed, fennel powder"],
    ["Ajwain", "masala", "g", 5, 100, 1.5, {"tsp": 2.2, "keep": 365}, "carom seeds, carom, ajowan, omam"],
    ["Amchur", "masala", "g", 5, 100, 2.5, {"tsp": 2.5, "keep": 270}, "amchoor, dry mango powder, amchur powder, amchoor powder, mango powder"],
    ["Kasuri methi", "masala", "g", 4, 25, 0.8, {"tsp": 0.6, "keep": 270}, "kasoori methi, dried fenugreek leaves, dry fenugreek leaves"],
    ["Saffron", "masala", "g", 0.05, 1, 0.05, {"tsp": 0.7, "each": 0.01, "keep": 540}, "kesar, saffron strands, kesar strands"],
    ["Poppy seeds", "masala", "g", 5, 100, 6, {"tsp": 2.9, "keep": 180}, "khus khus, khas khas, posto, kasa kasa"],
    ["Dry ginger powder", "masala", "g", 2, 50, 1, {"tsp": 1.8, "keep": 365}, "ginger powder, saunth, sonth, sukku"],
    ["Whole garam masala", "masala", "g", 8, 100, 4, {"tsp": 2, "keep": 365}, "khada masala, sabut garam masala, whole spices mix"],

    ["Toor dal", "dals", "g", 350, 1000, 100, {"cup": 200, "cooked": 2.5, "keep": 240}, "tur dal, arhar dal, arhar, toor, tuvar dal, tuver dal, thuvaram paruppu, togari bele, pigeon peas, split pigeon peas"],
    ["Moong dal", "dals", "g", 150, 500, 100, {"cup": 200, "cooked": 2.5, "keep": 240}, "mung dal, yellow moong dal, split moong dal, moong, paasi paruppu, hesaru bele"],
    ["Urad dal", "dals", "g", 150, 500, 5, {"cup": 200, "tsp": 4, "cooked": 2.5, "keep": 240}, "urad, black gram, split black gram, ulundu, uddina bele, minapappu"],
    ["Chana dal", "dals", "g", 120, 500, 5, {"cup": 200, "tsp": 4, "cooked": 2.3, "keep": 240}, "bengal gram, split bengal gram, kadalai paruppu, kadale bele"],
    ["Masoor dal", "dals", "g", 120, 500, 100, {"cup": 195, "cooked": 2.5, "keep": 240}, "masoor, red lentils, red lentil, mysore paruppu, lentils"],
    ["Chickpeas", "dals", "g", 120, 500, 150, {"cup": 200, "cooked": 2.5, "keep": 300}, "kabuli chana, chole, white chana, chickpea, garbanzo beans, kabuli channa, chana"],
    ["Kala chana", "dals", "g", 70, 500, 150, {"cup": 200, "cooked": 2.3, "keep": 300}, "black chana, black chickpeas, brown chickpeas, kala channa"],
    ["Rajma", "dals", "g", 100, 500, 150, {"cup": 185, "cooked": 2.5, "keep": 300}, "kidney beans, red kidney beans, rajma chitra"],
    ["Green moong", "dals", "g", 80, 500, 100, {"cup": 200, "cooked": 3, "keep": 300}, "whole moong, green gram, sabut moong, moong sprouts, sprouted moong, whole green moong"],
    ["Moth beans", "dals", "g", 50, 500, 100, {"cup": 195, "cooked": 3, "keep": 300}, "matki, moth bean, moth, moth dal, sprouted matki"],
    ["Dried peas", "dals", "g", 50, 500, 100, {"cup": 200, "cooked": 2.3, "keep": 300}, "dry peas, white peas, vatana, safed vatana, dry green peas, dried green peas"],
    ["Roasted chana dal", "dals", "g", 40, 250, 20, {"cup": 130, "keep": 180}, "roasted gram, pottukadalai, dalia split, fried gram, hurigadale, bhuna chana"],

    ["Rice", "grains", "g", 2000, 5000, 150, {"cup": 190, "cooked": 3, "keep": 365, "or": ["Basmati rice"]}, "sona masoori, sona masoori rice, ponni rice, raw rice, boiled rice, white rice, brown rice, seeraga samba rice, seeraga samba, chawal, arisi, akki, kolam rice"],
    ["Basmati rice", "grains", "g", 350, 1000, 150, {"cup": 185, "cooked": 3, "keep": 540, "or": ["Rice"]}, "basmati, long grain rice, basmati chawal"],
    ["Idli rice", "grains", "g", 250, 1000, 200, {"cup": 195, "cooked": 3, "keep": 365, "or": ["Rice"]}, "dosa rice, idli dosa rice, salem rice"],
    ["Atta", "grains", "g", 2300, 5000, 250, {"cup": 125, "keep": 90}, "wheat flour, whole wheat flour, whole wheat atta, wheat atta, chakki atta, gehu atta, godhuma maavu, godhi hittu, multigrain atta"],
    ["Maida", "grains", "g", 80, 500, 60, {"cup": 125, "keep": 120}, "all purpose flour, refined flour, plain flour, refined wheat flour, white flour"],
    ["Besan", "grains", "g", 120, 500, 50, {"cup": 95, "keep": 120}, "gram flour, chickpea flour, kadalai maavu, kadale hittu, bengal gram flour"],
    ["Rava", "grains", "g", 120, 500, 85, {"cup": 170, "keep": 120}, "sooji, suji, semolina, rawa, bombay rava, sooji rava, upma rava"],
    ["Rice flour", "grains", "g", 70, 500, 30, {"cup": 140, "keep": 120}, "arisi maavu, akki hittu, chawal ka atta"],
    ["Ragi flour", "grains", "g", 100, 500, 60, {"cup": 125, "keep": 120}, "ragi, ragi atta, finger millet flour, nachni, nachni atta, nachni flour"],
    ["Bajra flour", "grains", "g", 80, 500, 100, {"cup": 125, "keep": 60}, "bajra atta, bajra, pearl millet flour"],
    ["Jowar flour", "grains", "g", 80, 500, 100, {"cup": 125, "keep": 60}, "jowar atta, jowar, sorghum flour"],
    ["Poha", "grains", "g", 120, 500, 90, {"cup": 90, "keep": 180}, "aval, flattened rice, beaten rice, avalakki, thick poha, chivda poha, atukulu, chira"],
    ["Puffed rice", "grains", "g", 25, 200, 30, {"cup": 15, "keep": 120}, "muri, murmura, mamra, kurmura, pori, mandakki, borugulu"],
    ["Vermicelli", "grains", "g", 50, 400, 50, {"cup": 100, "keep": 270}, "semiya, sevai, seviyan, sewai, vermicelli semiya"],
    ["Sabudana", "grains", "g", 40, 500, 85, {"cup": 170, "keep": 365}, "sago, tapioca pearls, javvarisi, sabbakki, saggubiyyam"],
    ["Oats", "grains", "g", 120, 1000, 40, {"cup": 90, "keep": 270}, "rolled oats, oat"],
    ["Corn flour", "grains", "g", 20, 100, 8, {"cup": 120, "keep": 540}, "cornflour, cornstarch, corn starch"],
    ["Dalia", "grains", "g", 70, 500, 80, {"cup": 160, "keep": 150}, "broken wheat, godhuma rava, lapsi, cracked wheat"],
    ["Dosa batter", "grains", "g", 500, 1000, 300, {"cup": 250, "keep": 5, "open": 4}, "idli batter, idli dosa batter, batter, dosa maavu, idli dosa maavu"],

    ["Milk", "dairy", "ml", 7000, 1000, 125, {"cup": 245, "d": 1.03, "keep": 2, "open": 3}, "doodh, toned milk, full cream milk, cow milk, buffalo milk, skimmed milk, double toned milk, paal, haalu, boiled milk"],
    ["Curd", "dairy", "g", 1500, 400, 60, {"cup": 245, "keep": 10, "open": 4}, "dahi, yogurt, yoghurt, thayir, mosaru, perugu, greek yogurt, thick curd, plain curd, hung curd"],
    ["Paneer", "dairy", "g", 300, 200, 200, {"cup": 150, "keep": 12, "open": 3}, "cottage cheese, malai paneer, paneer cubes"],
    ["Butter", "dairy", "g", 120, 500, 14, {"cup": 227, "keep": 180, "open": 60}, "salted butter, table butter, makhan, unsalted butter, white butter, vennai, benne"],
    ["Fresh cream", "dairy", "ml", 80, 250, 30, {"cup": 238, "d": 1, "keep": 90, "open": 4}, "cream, malai, cooking cream, low fat cream"],
    ["Cheese", "dairy", "g", 80, 200, 30, {"cup": 110, "each": 20, "keep": 150, "open": 21}, "cheese slices, cheese cubes, mozzarella, mozzarella cheese, processed cheese, cheddar"],
    ["Buttermilk", "dairy", "ml", 700, 500, 200, {"cup": 243, "d": 1.02, "keep": 5, "open": 2}, "chaas, butter milk, mor, majjige"],
    ["Khoya", "dairy", "g", 30, 200, 100, {"cup": 200, "keep": 10, "open": 4}, "mawa, khoa"],
    ["Condensed milk", "dairy", "g", 30, 400, 60, {"cup": 306, "keep": 270, "open": 10}, "sweetened condensed milk"],
    ["Ice cream", "dairy", "ml", 100, 700, 60, {"cup": 132, "each": 60, "d": 0.55, "keep": 180, "open": 45}, "vanilla ice cream, malai ice cream, kulfi"],
    ["Milk powder", "dairy", "g", 40, 500, 20, {"cup": 120, "keep": 270}, "skimmed milk powder, dairy whitener"],

    ["Onions", "vegetables", "g", 1500, 2000, 60, {"cup": 150, "pc": 100, "keep": 30}, "onion, red onion, pyaz, pyaaz, kanda, vengayam, eerulli, onion paste"],
    ["Sambar onions", "vegetables", "g", 150, 500, 60, {"cup": 140, "pc": 12, "keep": 25, "or": ["Onions"]}, "shallots, shallot, small onions, pearl onions, chinna vengayam, madras onions"],
    ["Tomatoes", "vegetables", "g", 1250, 1000, 90, {"cup": 180, "pc": 90, "keep": 8}, "tomato, tamatar, thakkali, tomato puree, tomato paste"],
    ["Potatoes", "vegetables", "g", 1250, 2000, 250, {"cup": 150, "pc": 110, "keep": 30}, "potato, aloo, alu, baby potatoes, urulai kizhangu, aloogadde, batata"],
    ["Ginger", "vegetables", "g", 80, 200, 8, {"cup": 96, "tsp": 2, "each": 25, "pc": 25, "inch": 8, "keep": 21}, "adrak, grated ginger, inji, shunti, fresh ginger, ginger paste"],
    ["Garlic", "vegetables", "g", 80, 250, 12, {"cup": 136, "tsp": 3, "clove": 3.5, "each": 3.5, "pc": 40, "keep": 45}, "lasan, lehsun, poondu, bellulli, garlic paste, peeled garlic"],
    ["Green chillies", "vegetables", "g", 60, 100, 5, {"cup": 90, "pc": 4, "keep": 12}, "green chilli, hari mirch, hari mirchi, pachai milagai, hasi menasinakai, chilli"],
    ["Coriander leaves", "vegetables", "g", 100, 100, 8, {"cup": 40, "each": 0.2, "pc": 100, "bunch": 100, "keep": 6}, "coriander, coriander leaf, hara dhania, dhania patta, kothamalli, kothmir, cilantro, dhania leaves, kottambari soppu"],
    ["Mint leaves", "vegetables", "g", 30, 60, 8, {"cup": 30, "each": 0.1, "pc": 60, "bunch": 60, "keep": 5}, "mint, pudina, mint leaf"],
    ["Curry leaves", "vegetables", "g", 12, 25, 1, {"cup": 15, "each": 0.1, "pc": 25, "bunch": 25, "keep": 12}, "curry leaf, kadi patta, kadi pata, karuveppilai, karibevu, curry patta"],
    ["Lemons", "vegetables", "pc", 5, 6, 45, {"tsp": 7.5, "pc": 45, "keep": 18}, "lemon, nimbu, lime, elumichai, nimbe, lemon juice, lime juice"],
    ["Carrots", "vegetables", "g", 400, 500, 80, {"cup": 125, "pc": 70, "keep": 14}, "carrot, gajar"],
    ["Beans", "vegetables", "g", 250, 250, 80, {"cup": 110, "pc": 6, "keep": 6}, "french beans, green beans, bean, farasbi"],
    ["Green peas", "vegetables", "g", 200, 500, 50, {"cup": 145, "keep": 60}, "peas, pea, matar, frozen peas, frozen green peas, fresh peas, pattani, batani"],
    ["Cauliflower", "vegetables", "g", 500, 600, 150, {"cup": 105, "pc": 600, "keep": 7}, "gobi, phool gobi, phool gobhi, gobhi, cauliflower florets"],
    ["Cabbage", "vegetables", "g", 400, 700, 250, {"cup": 90, "pc": 700, "keep": 14}, "patta gobi, patta gobhi, muttaikose, green cabbage"],
    ["Okra", "vegetables", "g", 300, 500, 250, {"cup": 100, "pc": 12, "keep": 5}, "bhindi, lady finger, ladies finger, vendakkai, bendekai"],
    ["Brinjal", "vegetables", "g", 300, 500, 200, {"cup": 85, "pc": 200, "keep": 6}, "baingan, eggplant, aubergine, begun, kathirikai, badanekai"],
    ["Capsicum", "vegetables", "g", 200, 250, 100, {"cup": 120, "pc": 120, "keep": 9}, "green capsicum, shimla mirch, bell pepper, red capsicum, yellow capsicum"],
    ["Spinach", "vegetables", "g", 300, 250, 200, {"cup": 30, "each": 6, "pc": 250, "bunch": 250, "keep": 4}, "palak, spinach leaves, keerai, palak leaves"],
    ["Fenugreek leaves", "vegetables", "g", 120, 250, 100, {"cup": 30, "pc": 250, "bunch": 250, "keep": 4}, "methi, methi leaves, fresh methi, vendhaya keerai"],
    ["Cucumber", "vegetables", "g", 400, 500, 150, {"cup": 130, "pc": 180, "keep": 8}, "kheera, kakdi, vellarikai"],
    ["Beetroot", "vegetables", "g", 200, 500, 150, {"cup": 135, "pc": 120, "keep": 18}, "beet, chukandar"],
    ["Radish", "vegetables", "g", 200, 500, 150, {"cup": 116, "pc": 150, "keep": 10}, "mooli, white radish, mullangi"],
    ["Bottle gourd", "vegetables", "g", 300, 700, 300, {"cup": 116, "pc": 700, "keep": 9}, "lauki, doodhi, ghiya, sorakkai, dudhi"],
    ["Bitter gourd", "vegetables", "g", 120, 250, 200, {"cup": 95, "pc": 90, "keep": 6}, "karela, pavakkai, bitter melon"],
    ["Pumpkin", "vegetables", "g", 200, 500, 250, {"cup": 116, "pc": 1500, "keep": 20}, "kaddu, red pumpkin, poosanikai"],
    ["Drumstick", "vegetables", "g", 120, 250, 100, {"cup": 100, "pc": 60, "keep": 7}, "moringa pods, murungakkai, sahjan"],
    ["Sweet corn", "vegetables", "g", 120, 200, 60, {"cup": 145, "pc": 120, "keep": 7}, "corn, corn kernels, makai, baby corn"],
    ["Mushrooms", "vegetables", "g", 100, 200, 200, {"cup": 75, "pc": 15, "keep": 4}, "mushroom, button mushrooms"],
    ["Sweet potato", "vegetables", "g", 120, 500, 200, {"cup": 135, "pc": 150, "keep": 18}, "shakarkandi"],
    ["Spring onions", "vegetables", "g", 60, 150, 30, {"cup": 60, "each": 15, "pc": 150, "bunch": 150, "keep": 6}, "spring onion, green onions, hara pyaz"],
    ["Raw mango", "vegetables", "g", 60, 500, 60, {"cup": 160, "pc": 200, "keep": 9}, "kacha aam, green mango, kairi"],
    ["Raw bananas", "vegetables", "pc", 2, 3, 240, {"cup": 140, "pc": 120, "keep": 6}, "raw banana, green banana, plantain, kaccha kela, vazhakkai, balekayi, banana raw"],
    ["Amaranth leaves", "vegetables", "g", 150, 250, 200, {"cup": 28, "pc": 250, "bunch": 250, "keep": 3}, "amaranth, chaulai, mulai keerai, arai keerai, thandu keerai, dantina soppu, green leafy vegetables, greens"],
    ["Coconut", "vegetables", "pc", 1.5, 2, 30, {"cup": 85, "pc": 300, "keep": 25, "open": 4}, "fresh coconut, grated coconut, nariyal, thengai, coconut pieces"],

    ["Bananas", "fruits", "pc", 14, 12, 110, {"cup": 150, "pc": 110, "keep": 5}, "banana, kela, vazhai pazham, elaichi banana, robusta banana"],
    ["Apples", "fruits", "g", 800, 1000, 150, {"cup": 115, "pc": 160, "keep": 20}, "apple, seb"],
    ["Mangoes", "fruits", "g", 1000, 1000, 200, {"cup": 165, "pc": 250, "keep": 6}, "mango, aam, alphonso mango, ripe mango, mango pulp"],
    ["Oranges", "fruits", "g", 600, 1000, 150, {"cup": 180, "pc": 150, "keep": 14}, "orange, santra, kinnow, mosambi, sweet lime"],
    ["Papaya", "fruits", "g", 600, 1000, 200, {"cup": 145, "pc": 1000, "keep": 5}, "papita"],
    ["Pomegranate", "fruits", "g", 400, 500, 60, {"cup": 170, "pc": 250, "keep": 20}, "anar, pomegranate seeds, pomegranate arils"],
    ["Grapes", "fruits", "g", 400, 500, 100, {"cup": 150, "each": 5, "keep": 7}, "grape, angoor, green grapes, black grapes"],
    ["Guava", "fruits", "g", 400, 500, 120, {"cup": 165, "pc": 120, "keep": 5}, "amrood, peru, koyya"],
    ["Watermelon", "fruits", "g", 1000, 2500, 300, {"cup": 150, "pc": 2500, "keep": 8}, "tarbooz"],
    ["Pineapple", "fruits", "g", 300, 1000, 150, {"cup": 165, "pc": 1000, "keep": 6}, "ananas"],

    ["Cooking oil", "oils", "ml", 700, 1000, 25, {"cup": 220, "d": 0.92, "keep": 270, "or": ["Groundnut oil", "Mustard oil", "Sesame oil", "Coconut oil"]}, "oil, sunflower oil, refined oil, vegetable oil, refined sunflower oil, soyabean oil, soybean oil, rice bran oil, tel, neutral oil, any oil"],
    ["Mustard oil", "oils", "ml", 250, 1000, 25, {"cup": 220, "d": 0.92, "keep": 270, "or": ["Cooking oil", "Groundnut oil"]}, "sarson tel, sarson ka tel, kachi ghani mustard oil"],
    ["Groundnut oil", "oils", "ml", 300, 1000, 25, {"cup": 218, "d": 0.92, "keep": 270, "or": ["Cooking oil"]}, "peanut oil, kadalai ennai, filtered groundnut oil"],
    ["Coconut oil", "oils", "ml", 120, 500, 20, {"cup": 218, "d": 0.92, "keep": 365, "or": ["Cooking oil"]}, "thengai ennai, nariyal tel"],
    ["Sesame oil", "oils", "ml", 120, 500, 15, {"cup": 220, "d": 0.92, "keep": 270, "or": ["Cooking oil"]}, "gingelly oil, til oil, nallennai, til ka tel"],
    ["Olive oil", "oils", "ml", 60, 500, 15, {"cup": 216, "d": 0.91, "keep": 365, "or": ["Cooking oil"]}, "extra virgin olive oil"],
    ["Ghee", "oils", "ml", 130, 500, 14, {"cup": 218, "d": 0.91, "keep": 270}, "desi ghee, cow ghee, clarified butter, nei, tuppa, buffalo ghee, neyyi"],

    ["Cashews", "dryfruits", "g", 50, 250, 15, {"cup": 130, "pc": 1.5, "keep": 150}, "cashew, cashew nuts, cashewnuts, kaju, mundhiri, godambi, cashew nut"],
    ["Almonds", "dryfruits", "g", 60, 250, 12, {"cup": 140, "pc": 1.2, "keep": 180}, "almond, badam"],
    ["Raisins", "dryfruits", "g", 30, 250, 8, {"cup": 150, "pc": 0.5, "keep": 270}, "raisin, kishmish, kismis, dry grapes, drakshi, golden raisins"],
    ["Peanuts", "dryfruits", "g", 100, 500, 25, {"cup": 145, "pc": 0.7, "keep": 120}, "peanut, groundnuts, groundnut, moongphali, mungfali, verkadalai, singdana, kadlekai"],
    ["Walnuts", "dryfruits", "g", 40, 250, 20, {"cup": 100, "pc": 5, "keep": 120}, "walnut, akhrot, walnut kernels"],
    ["Pistachios", "dryfruits", "g", 25, 200, 10, {"cup": 123, "pc": 0.6, "keep": 150}, "pistachio, pista, pistas"],
    ["Makhana", "dryfruits", "g", 40, 200, 25, {"cup": 15, "each": 0.4, "keep": 180}, "fox nuts, foxnuts, phool makhana, lotus seeds, fox nut"],
    ["Dates", "dryfruits", "g", 80, 500, 40, {"cup": 150, "pc": 8, "keep": 270}, "date, khajur, khajoor, dry dates"],
    ["Dried figs", "dryfruits", "g", 30, 200, 20, {"cup": 150, "pc": 10, "keep": 180}, "anjeer, figs, fig, dry figs"],
    ["Dry coconut", "dryfruits", "g", 25, 200, 15, {"cup": 80, "pc": 100, "keep": 120, "or": ["Coconut"]}, "desiccated coconut, copra, kopra, khopra, dried coconut, coconut powder, sukha nariyal"],
    ["Sesame seeds", "dryfruits", "g", 15, 100, 5, {"cup": 144, "tsp": 3, "keep": 270}, "til, sesame, white til, white sesame seeds, ellu"],
    ["Melon seeds", "dryfruits", "g", 10, 100, 10, {"cup": 130, "keep": 180}, "magaz, magaj"],

    ["Salt", "more", "g", 220, 1000, 8, {"cup": 280, "tsp": 6, "keep": 730}, "namak, table salt, iodised salt, iodized salt, common salt, uppu"],
    ["Rock salt", "more", "g", 25, 500, 6, {"cup": 260, "tsp": 5.5, "keep": 730}, "sendha namak, saindhava lavana, himalayan pink salt, pink salt, vrat salt, indhu uppu"],
    ["Black salt", "more", "g", 5, 200, 1.5, {"tsp": 5, "keep": 730}, "kala namak"],
    ["Sugar", "more", "g", 650, 1000, 15, {"cup": 200, "tsp": 4.2, "keep": 730}, "cheeni, chini, shakkar, white sugar, brown sugar, sakkarai, sakkare, powdered sugar, icing sugar"],
    ["Jaggery", "more", "g", 120, 500, 20, {"cup": 175, "tsp": 3.7, "keep": 240}, "gur, vellam, bella, gud, jaggery powder, bellam"],
    ["Tea leaves", "more", "g", 110, 500, 4, {"cup": 90, "tsp": 2, "each": 2, "keep": 365}, "tea, tea powder, chai patti, chai, tea leaf, tea dust, black tea"],
    ["Green tea", "more", "g", 15, 100, 2, {"tsp": 1.8, "each": 2, "keep": 365}, "green tea bags, green tea leaves"],
    ["Coffee powder", "more", "g", 60, 200, 10, {"cup": 85, "tsp": 1.8, "keep": 180, "or": ["Instant coffee"]}, "coffee, filter coffee powder, filter coffee, ground coffee, coffee beans"],
    ["Instant coffee", "more", "g", 25, 100, 4, {"cup": 60, "tsp": 1.5, "keep": 540, "or": ["Coffee powder"]}, "instant coffee powder, soluble coffee"],
    ["Instant noodles", "more", "g", 140, 280, 70, {"cup": 60, "pc": 70, "pack": 70, "keep": 240}, "noodles, noodle, maggi, maggi noodles, masala noodles"],
    ["Papad", "more", "g", 50, 200, 20, {"pc": 10, "keep": 180}, "appalam, pappadam, papadum, appadam"],
    ["Pav", "more", "pc", 6, 8, 160, {"pc": 40, "keep": 4}, "pav buns, pao, ladi pav, pav bread, bun, buns, dinner rolls"],
    ["Bread", "more", "g", 400, 400, 60, {"each": 28, "slice": 28, "pc": 400, "keep": 4}, "bread slices, brown bread, wheat bread, white bread, sandwich bread, whole wheat bread, milk bread"],
    ["Eggs", "more", "pc", 10, 12, 100, {"pc": 50, "keep": 21}, "egg, anda, ande, muttai, motte, brown eggs, boiled eggs"],
    ["Sev", "more", "g", 60, 200, 40, {"cup": 65, "keep": 90}, "thick sev, nylon sev, ratlami sev, bhujia, aloo bhujia"],
    ["Farsan", "more", "g", 60, 400, 40, {"cup": 75, "keep": 90}, "mixture, namkeen, chivda, mixed farsan"],
    ["Tamarind", "more", "g", 40, 500, 10, {"cup": 240, "tsp": 5, "keep": 365}, "imli, puli, hunase hannu, tamarind paste, tamarind pulp, tamarind water, tamarind extract"],
    ["Ginger garlic paste", "more", "g", 70, 200, 11, {"cup": 255, "tsp": 5.5, "keep": 180, "open": 60}, "garlic ginger paste, adrak lehsun paste, adrak lasan paste"],
    ["Pickle", "more", "g", 60, 400, 15, {"cup": 250, "keep": 365}, "mango pickle, achar, lemon pickle, mixed pickle, oorugai, lime pickle"],
    ["Honey", "more", "g", 40, 250, 10, {"cup": 340, "d": 1.42, "keep": 540}, "shahad, madhu, pure honey"],
    ["Vinegar", "more", "ml", 15, 500, 5, {"cup": 240, "d": 1, "keep": 730}, "white vinegar, sirka"],
    ["Tomato ketchup", "more", "g", 80, 500, 20, {"cup": 270, "keep": 270, "open": 45}, "ketchup, tomato sauce"],
    ["Green chutney", "more", "g", 30, 200, 30, {"cup": 250, "tsp": 5.2, "keep": 5}, "mint chutney, pudina chutney, coriander chutney, hari chutney, mint coriander chutney"],
    ["Tamarind chutney", "more", "g", 20, 200, 30, {"cup": 290, "tsp": 6, "keep": 60}, "imli chutney, sweet chutney, meethi chutney, sweet tamarind chutney, date and tamarind chutney"],
    ["Soy sauce", "more", "ml", 15, 200, 5, {"cup": 280, "d": 1.17, "keep": 540}, "soya sauce, dark soy sauce"],
    ["Baking soda", "more", "g", 4, 100, 1, {"tsp": 4.8, "keep": 540}, "cooking soda, meetha soda, soda bicarbonate, sodium bicarbonate, appa soda"],
    ["Baking powder", "more", "g", 4, 100, 3, {"tsp": 4.2, "keep": 365}, "double acting baking powder"],
    ["Coconut milk", "more", "ml", 60, 200, 200, {"cup": 235, "d": 1, "keep": 365, "open": 3}, "thick coconut milk, thengai paal, thin coconut milk"],
    ["Peanut butter", "more", "g", 60, 350, 15, {"cup": 255, "keep": 240}, "groundnut butter"],
    ["Soya chunks", "more", "g", 40, 200, 50, {"cup": 55, "keep": 270}, "soy chunks, meal maker, nutri nuggets, soya nuggets"],
    ["Biscuits", "more", "g", 250, 250, 30, {"pc": 7, "keep": 180}, "biscuit, marie biscuits, cookies"],
    ["Chicken", "more", "g", 500, 500, 500, {"cup": 140, "keep": 2}, "chicken curry cut, boneless chicken, chicken breast, chicken pieces, chicken thighs"],
    ["Mutton", "more", "g", 250, 500, 500, {"cup": 140, "keep": 2}, "lamb, goat meat, mutton pieces, mutton curry cut"],
    ["Fish", "more", "g", 300, 500, 500, {"cup": 140, "keep": 2}, "fish fillets, fish pieces, fish fillet"]
  ];
  // These end like a product above and are something else.
  const NOT = "sour cream, whipping cream powder, cream cheese, almond milk, soy milk, soya milk, oat milk, badam milk, flavoured milk, " +
    "chocolate milk, rose milk, cocoa butter, cheese spread, hair oil, idli rava, curry leaf powder, moringa leaves, curd rice, lemon rice, fried rice, " +
    "coconut water, cooked dal water, custard apple, rose apple, betel leaves, chicken masala, green tea extract, cold coffee, black pepper sauce";
  const SCRIPTS = {
    "Turmeric powder": "हल्दी, மஞ்சள் தூள், மஞ்சள், ಅರಿಶಿನ", "Red chilli powder": "लाल मिर्च, लाल मिर्च पाउडर, மிளகாய் தூள், ಖಾರದ ಪುಡಿ", "Coriander powder": "धनिया पाउडर, மல்லி தூள், ಧನಿಯಾ ಪುಡಿ",
    "Cumin seeds": "जीरा, சீரகம், ಜೀರಿಗೆ", "Mustard seeds": "राई, सरसों, கடுகு, ಸಾಸಿವೆ", "Garam masala": "गरम मसाला, கரம் மசாலா, ಗರಂ ಮಸಾಲ", "Hing": "हींग, பெருங்காயம், ಇಂಗು",
    "Toor dal": "अरहर दाल, तूर दाल, துவரம் பருப்பு, ತೊಗರಿ ಬೇಳೆ", "Moong dal": "मूंग दाल, பாசிப்பருப்பு, ಹೆಸರು ಬೇಳೆ", "Urad dal": "उड़द दाल, உளுத்தம் பருப்பு, உளுந்து, ಉದ್ದಿನ ಬೇಳೆ",
    "Chana dal": "चना दाल, கடலைப் பருப்பு, ಕಡಲೆ ಬೇಳೆ", "Rice": "चावल, அரிசி, ಅಕ್ಕಿ", "Atta": "आटा, கோதுமை மாவு, ಗೋಧಿ ಹಿಟ್ಟು", "Besan": "बेसन, கடலை மாவு, ಕಡಲೆ ಹಿಟ್ಟು", "Rava": "सूजी, ரவை, ರವೆ",
    "Poha": "पोहा, அவல், ಅವಲಕ್ಕಿ", "Milk": "दूध, பால், ಹಾಲು", "Curd": "दही, தயிர், ಮೊಸರು", "Paneer": "पनीर, பனீர், ಪನೀರ್", "Butter": "मक्खन, வெண்ணெய், ಬೆಣ್ಣೆ",
    "Onions": "प्याज, प्याज़, வெங்காயம், ಈರುಳ್ಳಿ", "Tomatoes": "टमाटर, தக்காளி, ಟೊಮೆಟೊ", "Potatoes": "आलू, உருளைக்கிழங்கு, ಆಲೂಗಡ್ಡೆ", "Ginger": "अदरक, இஞ்சி, ಶುಂಠಿ", "Garlic": "लहसुन, பூண்டு, ಬೆಳ್ಳುಳ್ಳಿ",
    "Green chillies": "हरी मिर्च, பச்சை மிளகாய், ಹಸಿ ಮೆಣಸಿನಕಾಯಿ", "Coriander leaves": "हरा धनिया, கொத்தமல்லி, ಕೊತ್ತಂಬರಿ ಸೊಪ್ಪು", "Curry leaves": "करी पत्ता, கறிவேப்பிலை, ಕರಿಬೇವು", "Lemons": "नींबू, எலுமிச்சை, ನಿಂಬೆಹಣ್ಣು",
    "Bananas": "केला, வாழைப்பழம், ಬಾಳೆಹಣ್ಣು", "Cooking oil": "तेल, எண்ணெய், ಎಣ್ಣೆ", "Ghee": "घी, நெய், ತುಪ್ಪ", "Salt": "नमक, உப்பு, ಉಪ್ಪು", "Sugar": "चीनी, சர்க்கரை, ಸಕ್ಕರೆ", "Jaggery": "गुड़, வெல்லம், ಬೆಲ್ಲ",
    "Tea leaves": "चाय पत्ती, चाय, தேயிலை, ಚಹಾ ಪುಡಿ", "Coffee powder": "कॉफी, காபி தூள், ಕಾಫಿ ಪುಡಿ", "Eggs": "अंडे, अंडा, முட்டை, ಮೊಟ್ಟೆ"
  };
  // One line of a recipe that means several things.
  const GROUPS = {
    'whole spice': ['Bay leaves', 'Cinnamon', 'Cloves', 'Cardamom'], 'tempering spice': ['Mustard seeds', 'Cumin seeds', 'Dry red chillies'],
    'mixed vegetable': ['Carrots', 'Beans', 'Green peas'], 'vegetable': ['Carrots', 'Beans', 'Green peas'],
    'cooked dal water': ['Toor dal'], 'dal water': ['Toor dal'], 'dal': ['Toor dal'], 'salt pepper': ['Salt', 'Black pepper']
  };
  const SPARE = 250;                                        // grams of mixed vegetables when no amount is given

  // ---- words ----
  const SPELL = { chili: 'chilli', chilly: 'chilli', chile: 'chilli', chilie: 'chilli', leave: 'leaf', dhal: 'dal', daal: 'dal', dhall: 'dal', paner: 'paneer', masalas: 'masala' };
  const PLURAL = w => w.length < 4 || /(ss|us|is)$/.test(w) ? w : /leaves$/.test(w) ? 'leaf' : /ies$/.test(w) ? w.slice(0, -3) + 'y'
    : /(sh|ch|x|o|ss)es$/.test(w) ? w.slice(0, -2) : w.replace(/s$/, '');
  const words = s => (String(s == null ? '' : s).normalize('NFC').replace(/[\u200b-\u200d]/g, '').toLowerCase().replace(/&/g, ' and ').match(/[\p{L}\p{M}\p{N}]+/gu) || [])
    .map(w => { w = PLURAL(w); return SPELL[w] || w; });
  const TAIL = new Set(words('chopped sliced diced cubed cubes crushed grated crumbled shredded minced slit peeled boiled cooked roasted toasted soaked drained washed ' +
    'rinsed halved torn beaten melted softened finely roughly coarsely lightly thinly fresh dried optional pack packet pouch bag box jar bottle tin premium organic ' +
    'pure natural unpolished special large medium small big whole raw ripe split loose deseeded cleaned frozen thawed cooked separately well'));
  const HEAD = new Set([...TAIL, ...words('a an the of some few little more extra plain thick thin hot warm cold good quality freshly')]);
  const BY = new Map(PRODUCTS.map(([name, cat, unit, week, size, line, more, also]) =>
    [name, { name, cat, unit, week, size, line, ...more, also }]));
  const ALIAS = new Map();
  for (const p of BY.values()) for (const a of [p.name, ...p.also.split(', ')]) ALIAS.set(words(a).join(' '), p);
  // The same staples as people write them in Hindi, Tamil and Kannada, for what is typed by hand.
  for (const [name, also] of Object.entries(SCRIPTS)) for (const a of also.split(', ')) ALIAS.set(words(a).join(' '), BY.get(name));
  for (const a of NOT.split(', ')) ALIAS.set(words(a).join(' '), null);
  // And every product as the page calls it now, in the language of the cook: {English: translated} from /api/strings.
  let native = new Map(), whole = new Map(), nativeOf;
  const letters = s => String(s == null ? '' : s).normalize('NFC').replace(/[\u200b-\u200d]/g, '').trim().toLowerCase();
  function inOwnWords(said) {
    const names = typeof S === 'object' && S.t?.names || null;
    if (names !== nativeOf) {
      nativeOf = names; native = new Map(); whole = new Map([...BY.keys()].map(n => [letters(n), n]));
      for (const p of BY.values()) { const own = names?.[p.name], w = words(own).join(' '); if (w && !native.has(w)) native.set(w, p); if (w && !whole.has(letters(own))) whole.set(letters(own), p.name); }
    }
    return native.get(said);
  }
  const known = said => ALIAS.has(said) ? ALIAS.get(said) : inOwnWords(said);        // null: known as something else, undefined: not known
  // Who types the very word that stands on the page, or "curd" for "Curd", means the product itself, so its name follows the language like all others.
  const plainName = name => { inOwnWords(''); return whole.get(letters(name)) || name; };
  const trim = list => { let n = list.length; while (n > 1 && TAIL.has(list[n - 1]) && known(list.slice(0, n).join(' ')) === undefined) n--; return list.slice(0, n); };

  // The product a name means. The last words say what a thing is: "tomato ketchup" is not tomato, "toned milk" is milk.
  function product(name, cat) {
    const list = trim(words(String(name == null ? '' : name).replace(/\d[\d.]*\s*(kgs?|gms?|g|ml|ltr|l)\b/gi, ' ')));
    for (let i = 0; i < list.length; i++) {
      const said = list.slice(i).join(' ');
      const p = known(said); if (p === undefined) continue;                          // a pack of "Coriander" from the masala shelf is the powder
      return p && cat === 'masala' && p.cat !== 'masala' && ALIAS.get(said + ' powder') || p;
    }
    return null;
  }
  const kindOf = item => BY.get(item.kind) || null;
  // The products somebody speaks of, "how much curd is left": {items: what is in the kitchen, none: the names of what is not}. cat: only on this shelf.
  // Other languages hang small words on a name ("தக்காளியை"), so there its beginning counts.
  function asked(text, cat) {
    const said = words(text), stem = w => w.replace(/\p{M}+$/u, ''), items = [], none = [], own = data().items.filter(i => !cat || i.cat === cat); inOwnWords('');
    const stems = new Map([...ALIAS, ...native].filter(([k, p]) => p && !/[a-z]/.test(k) && stem(k).length > 2).map(([k, p]) => [stem(k), p]));
    const near = s => { if (!/[a-z]/.test(s)) for (let cut = 0; cut < 4; cut++) { const p = stems.get(stem(s.slice(0, s.length - cut))); if (p) return p; } };
    for (let i = 0; i < said.length; i++) for (let n = Math.min(4, said.length - i); n; n--) {
      const s = said.slice(i, i + n).join(' '), named = own.filter(x => words(x.name).join(' ') === s), p = known(s) ?? near(s);
      const got = named.length ? named : p ? own.filter(x => x.kind === p.name) : [];
      if (!got.length && !(p && (!cat || p.cat === cat))) continue;
      if (got.length) items.push(...got.filter(x => !items.includes(x))); else none.push(typeof S === 'object' && S.t?.names?.[p.name] || p.name);
      i += n - 1; break;
    }
    return { items: items.slice(0, 4), none: [...new Set(none)].slice(0, 2) };
  }

  // ---- amounts ----
  const round = n => Math.round(n * 1000) / 1000;
  // g per cup, spoon or piece; null when a kitchen would not measure the thing that way
  const cup = p => p.cup || (p.tsp ? p.tsp * 48 : 0), tsp = p => p.tsp || (p.cup ? p.cup / 48 : 0);
  const fromGrams = (p, g, unit) => unit === 'g' ? g : unit === 'ml' ? g / (p && p.d || 1) : p && p.pc ? g / p.pc : null;
  const toGrams = (p, n, unit) => unit === 'g' ? n : unit === 'ml' ? n * (p && p.d || 1) : p && p.pc ? n * p.pc : null;
  // kg, litres and bunches in the units that are kept
  const plainUnit = (unit, size, k) => unit === 'kg' ? { unit: 'g', size: Number(size) * 1000 } : unit === 'l' ? { unit: 'ml', size: Number(size) * 1000 }
    : { unit: unit === 'bunch' ? 'pc' : ['g', 'ml', 'pc'].includes(unit) ? unit : k ? k.unit : 'g', size: Number(size) };
  const convert = (p, n, from, to) => { if (from === to) return n; const g = toGrams(p, n, from); return g === null ? null : fromGrams(p, g, to); };

  // ---- days ----
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = (plus = 0) => { const d = new Date(); return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus)); };
  const at0 = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const daysTo = s => Math.round((at0(s) - at0(today())) / DAY);
  const plus = (s, n) => new Date(at0(s) + n * DAY).toISOString().slice(0, 10);
  const day = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(at0(s)) && new Date(at0(s)).toISOString().slice(0, 10) === s ? s : '';

  // ---- reading a line of a recipe: "2 and a quarter cups water", "1 tbsp misal masala or goda masala" ----
  const PART = { '½': ' 1/2', '¼': ' 1/4', '¾': ' 3/4', '⅓': ' 1/3', '⅔': ' 2/3', '⅛': ' 1/8' };
  const NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  const UNIT = [['kg', /^(kgs?|kilos?|kilograms?)$/], ['g', /^(gms?|grams?|g|gr)$/], ['l', /^(l|lt|ltr|lit(er|re)s?)$/], ['ml', /^(mls?|millilit(er|re)s?)$/],
    ['cup', /^(cups?|bowls?)$/], ['katori', /^katoris?$/], ['glass', /^glass(es)?$/], ['ladle', /^ladles?(ful)?$/], ['tbsp', /^(tbsps?|tbs|tablespoons?(ful)?)$/],
    ['tsp', /^(tsps?|teaspoons?(ful)?)$/], ['pinch', /^(pinch(es)?|dash(es)?)$/], ['handful', /^handfuls?$/], ['bunch', /^bunch(es)?$/], ['sprig', /^(sprigs?|stems?|stalks?)$/],
    ['strand', /^strands?$/], ['inch', /^(inch(es)?)$/], ['packet', /^(packets?|packs?|sachets?|pouch(es)?)$/], ['slice', /^slices?$/], ['piece', /^(pieces?|pcs?|nos?|sticks?|pods?|bulbs?|heads?)$/]];
  const unitOf = w => (UNIT.find(([, re]) => re.test(w)) || [''])[0];

  function fraction(s) {                                   // "half" and friends become numbers, "1 and 0.5" and "1 to 2" one number
    return s.replace(/(\d),(\d{3})(?!\d)/g, '$1$2').replace(/(\d),(\d{1,2})(?=\s*[a-z])/g, '$1.$2').replace(/[½¼¾⅓⅔⅛]/g, c => PART[c]).replace(/(\d)\s*(-|–|to)\s*(\d+(\.\d+)?)(?=\s)(?!\s*inch)/g, (all, a, _, b) => +b > +a ? String((+a + +b) / 2) : all)
      .replace(/\b(\d+)\s*\/\s*(\d+)\b/g, (all, a, b) => +b ? String(+a / +b) : all)
      .replace(/\bthree[ -]quarters?\b/g, '0.75').replace(/\btwo[ -]thirds?\b/g, '0.667').replace(/\b(a |one )?quarter\b/g, '0.25').replace(/\b(a |one )?third\b/g, '0.333')
      .replace(/\b(a |one )?half( an?)?\b/g, '0.5').replace(/\b(?:(\d+(?:\.\d+)?)|a|one)? ?dozen\b/g, (_, a) => String((a || 1) * 12)).replace(/\b[a-z]+\b/g, w => NUMBER[w] || w).replace(/\b(\d+)\s+(?:and\s+)?(0?\.\d+)\b/g, (_, a, b) => String(+a + +b));
  }
  // {n, unit, few, rest}. n is 0 when the line gives no amount.
  function amount(s) {
    let m = s.match(/^(?:about |around |approx\.? |roughly |heaped |level |scant )?(\d+(?:\.\d+)?)\s*/), rest = m ? s.slice(m[0].length) : s, n = m ? +m[1] : 0;
    if (!m && (m = s.match(/^(?:an? )?(few|couple|pair)\b(?: of)?\s*/))) { n = m[1] === 'few' ? 0 : 2; rest = s.slice(m[0].length); }
    else if (!m && (m = s.match(/^an? (?:small |big |large |generous )?/))) { n = 1; rest = s.slice(m[0].length); }
    rest = rest.replace(/^-(?=inch)/, '').replace(/^(?:heaped |level |full |big )/, '').replace(/^x\s+/, '');
    const size = (rest.match(/^(?:very )?(small|medium|large|big)(?:[ -]sized?)?\s+/) || s.match(/\b(small|large|big)\b/) || [])[1] || '';
    rest = rest.replace(/^(?:very )?(small|medium|large|big)(?:[ -]sized?)?\s+/, '');
    m = rest.match(/^([a-z]+)\.?(?=\s|$)(?:\s+of(?=\s))?\s*/);
    let unit = m ? unitOf(m[1]) : '';
    if (unit && m[0].length < rest.length) rest = rest.slice(m[0].length).replace(/^of\s+/, ''); else unit = '';
    return { n: n || (unit && unit !== 'strand' ? 1 : 0), unit, size, rest };
  }
  function grams(p, a, before) {
    const { n, unit } = a;
    if (!n && !unit) return p.line;
    const grown = p.cooked && before && /\b(cooked|boiled|sprouted|sprouts|steamed|leftover)\b/.test(before) ? p.cooked : 1;
    const c = cup(p) || 200, by = { g: 1, kg: 1000, ml: p.d || c / 240, l: 1000 * (p.d || c / 240), cup: c, katori: c * .625, glass: c * .83, ladle: c / 4,
      tbsp: tsp(p) ? tsp(p) * 3 : 15, tsp: tsp(p) || 5, pinch: (tsp(p) || 5) / 12, handful: c / 4 };
    if (unit in by) return n * by[unit] / grown;
    if (unit === 'bunch') return n * (p.pc || 100);
    if (unit === 'sprig') return n * (p.name === 'Curry leaves' ? 1.5 : 3);
    if (unit === 'strand') return n * (p.each || .01) || p.line;
    if (unit === 'inch') return n * (p.inch || p.each || 5);
    if (unit === 'packet') return n * (p.pack || p.size * (p.unit === 'pc' ? p.pc : p.d && p.unit === 'ml' ? p.d : 1));
    if (unit === 'slice') return n * (p.slice || (p.pc || 80) / 8);
    if (unit === 'clove') return n * (p.clove || p.each || 1);
    const one = unit === 'piece' && p.name === 'Garlic' ? p.pc : p.each || p.pc;
    if (!one) return p.line;                                // "2 turmeric": nobody counts it, so the usual amount
    return n * one * (a.size === 'small' ? (n > 7 ? .4 : .65) : a.size === 'large' || a.size === 'big' ? 1.5 : 1);
  }

  // The products a line asks for, each with grams and with what may take its place: [{names: [product], g}]
  function read(line) {
    let s = fraction(String(line == null ? '' : line).toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim());
    let weighed = 0;
    s = s.replace(/\(([^)]*)\)/g, (_, inside) => {           // "2 packets (70 g each)", "1 cup (190 g)"
      const m = inside.match(/(\d+(?:\.\d+)?)\s*(kg|g|gm|gms|grams?|ml)\b(\s*each)?/);
      if (m && !weighed) weighed = +m[1] * (m[2] === 'kg' ? 1000 : 1) * (m[3] ? parseFloat(s) || 1 : 1);
      return ' ';
    }).replace(/\bto taste\b|\bas (needed|required|per taste)\b|\b(to|for) (serve|serving|garnish(ing)?|the garnish)\b/g, ' ')
      .replace(/\bginger( and |-)garlic\b/g, 'ginger garlic').replace(/\bginger garlic(?! paste)/g, 'ginger, garlic').replace(/\bsalt and pepper\b/g, 'salt, pepper')
      .replace(/^(?:the )?(juice|zest|pulp|seeds) of /, '').replace(/\s+/g, ' ').replace(/[\s,.;]+$/, '').trim();
    const last = s.match(/^([^\d]+?)\s*(?:[,:–-]\s*|\s)(\d[\d.]*(?:\s*[a-z]+)?(?: [a-z]+)?)$/);       // "Paneer - 200 g", "ghee, 2 tbsp"
    if (last && !/^\d/.test(s) && (unitOf(last[2].replace(/[\d.\s]+/, '').split(' ')[0]) || /^[\d.]+( ?(small|medium|large|big))?$/.test(last[2]))) s = last[2].replace(/^([\d.]+)([a-z])/, '$1 $2') + ' ' + last[1];
    const a = amount(s.replace(/^(\d+(?:\.\d+)?)(kg|g|gms?|ml|l|tsp|tbsp)\b/, '$1 $2'));
    let rest = a.rest;
    rest = rest.replace(/^(?:sticks?|pieces?|knobs?) (?:of )?(?=ginger|cinnamon)/, '');
    const clove = rest.match(/^cloves?(?: of)? (garlic.*)$/) || rest.match(/^(garlic) cloves?\b/);
    if (clove && a.unit !== 'cup') { a.unit = 'clove'; rest = clove[1]; }
    if (weighed) { a.n = weighed; a.unit = 'g'; }
    if (a.size === 'small' && a.n > 5 && /^onions\b/.test(rest)) { rest = 'sambar ' + rest; a.size = ''; }            // "10 small onions" are the little ones

    // "mixed vegetables: carrot, beans, peas": the amount is for all of them together
    const colon = rest.indexOf(':'), listed = colon > 0 ? names(rest.slice(colon + 1), true) : [], head = plain(colon > 0 ? rest.slice(0, colon) : rest);
    if (listed.length > 1) return share(listed, a, head);
    const group = GROUPS[words(rest.split(',')[0]).filter(w => !HEAD.has(w)).join(' ')] || GROUPS[words(head).join(' ')];
    if (group) {
      const list = group.map(n => [BY.get(n)]);
      if (/vegetable/.test(rest) && !a.n) return list.map(p => ({ names: p, g: SPARE / list.length }));
      if (/dal water/.test(rest)) return [{ names: list[0], g: 15 }];
      return a.n && a.unit ? share(list, a, head) : list.map(p => ({ names: p, g: /^dal/.test(rest) && a.n ? grams(p[0], a, rest) : p[0].line }));
    }
    const list = names(rest, false);
    for (const kinds of list) if (!kinds[0].name) kinds[0].count = a.n;
    if (list.length < 2) return list.map(p => ({ names: p, g: grams(p[0], a, rest.split(',')[0]) }));
    if (a.unit === 'g' || a.unit === 'handful' || a.unit === 'cup' || a.unit === 'bunch') return share(list, a, '');
    return list.map((p, i) => ({ names: p, g: i && a.n && !a.unit ? p[0].line : grams(p[0], a, i ? '' : rest.split(',')[0]) }));
  }
  const share = (list, a, before) => list.map(p => ({ names: p, g: grams(p[0], { ...a, n: a.n / list.length }, before) }));
  // "oil for frying", "paneer cut into cubes": what comes after is not the product
  const plain = s => s.replace(/^of /, '').split(/ (?:for|cut|as|in|into|to|from|with|per|plus|preferably|about|at|if|such|until|on) /)[0];
  const WATER = /^(?:(?:hot|warm|cold|boiling|lukewarm|drinking|ice|iced|chilled|more|enough|some|room temperature|tepid) )*(?:water|ice|ice cubes?)$/;
  function names(s, all) {
    const list = [];
    s.split(/,|;| and | plus | \+ /).forEach((part, i) => {
      const said = plain(part.trim());
      if (!said || WATER.test(said)) return;
      const kinds = said.split(/ or |\//).map(x => i && !all ? exact(x) : inLine(x)).filter(Boolean);
      if (!kinds.length && i === 0 && !all) kinds.push({ name: '', said: words(said).join(' '), line: 0 });       // not in our list: one's own product perhaps
      if (kinds.length) list.push(kinds);
    });
    return list;
  }
  const exact = s => { const list = words(s); while (list.length && HEAD.has(list[0]) && !ALIAS.has(list.join(' '))) list.shift(); return ALIAS.get(trim(list).join(' ')) || null; };
  const inLine = s => product(s) || exact(s);

  // ---- what is kept ----
  let cache = null, seen, kept = true, met = false;           // seen: the stored text that cache was read from
  const text = (s, n) => Array.from(String(s == null ? '' : s)).slice(0, n).join('').trim();
  const amountOf = n => { n = Number(n); return Number.isFinite(n) && n > 0 && n < 1e15 ? round(n) : 0; };      // nothing is cut down: odd() asks about what is unlikely
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const list = v => Array.isArray(v) ? v.filter(isObj) : [];
  // The nutrition table of a pack: {per: 100, unit: 'g', rows: {energy: 354}, less: ['trans']}. The units belong to the rows (app/labels.py).
  const FOOD = { energy: 'kcal', protein: 'g', carbs: 'g', sugars: 'g', added: 'g', fat: 'g', saturated: 'g', trans: 'g', fibre: 'g', cholesterol: 'mg', sodium: 'mg', calcium: 'mg' };
  const cleanFood = f => {
    if (!isObj(f) || !isObj(f.rows) || !amountOf(f.per)) return null;
    const rows = Object.keys(FOOD).filter(k => f.rows[k] != null && String(f.rows[k]).trim() !== '' && Number(f.rows[k]) >= 0 && Number(f.rows[k]) < 1e5).map(k => [k, round(Number(f.rows[k]))]);
    return rows.length ? { per: amountOf(f.per), unit: f.unit === 'ml' ? 'ml' : 'g', rows: Object.fromEntries(rows), less: rows.map(([k]) => k).filter(k => Array.isArray(f.less) && f.less.includes(k)) } : null;
  };
  const cleanPack = p => {
    const left = amountOf(p.left), food = cleanFood(p.food);
    return { id: text(p.id, 40) || newId(), size: Math.max(amountOf(p.size), left), left, made: day(p.made), expires: day(p.expires), added: day(p.added) || today(), brand: text(p.brand, 60),
      ...(day(p.opened) && { opened: p.opened }), ...(amountOf(p.thrown) && { thrown: amountOf(p.thrown) }), ...(food && { food }) };
  };
  const cleanUse = u => ({ at: Number(u.at) || 0, qty: amountOf(u.qty), dish: text(u.dish, 200), ...(u.chat && { chat: text(u.chat, 200) }), ...(u.past === true && { past: true }),
    packs: list(u.packs).map(p => ({ id: String(p.id), qty: amountOf(p.qty) })) });
  const cleanItem = i => oneBrand({ id: text(i.id, 40), name: text(i.name, 80), brand: '', cat: CATS.some(c => c.key === i.cat) ? i.cat : 'more',
    unit: ['g', 'ml', 'pc'].includes(i.unit) ? i.unit : 'g', kind: BY.has(i.kind) ? i.kind : product(i.name, i.cat)?.name || '',
    packs: list(i.packs).map(p => cleanPack({ ...p, brand: p.brand == null ? i.brand : p.brand })).slice(-PACKS), uses: list(i.uses).map(cleanUse).slice(-USES),
    other: list(i.other).map(cleanUse).slice(-USES), sample: !!i.sample, ...(i.bunch === true && { bunch: true }) });
  // The brand is printed on a pack, so it belongs to the pack. item.brand is there only while all packs have the same one.
  const brandsOf = item => { const some = item.packs.some(p => p.left > 0); return [...new Set(item.packs.filter(p => !some || p.left > 0).map(p => p.brand))]; };
  const oneBrand = item => { const b = brandsOf(item); item.brand = b.length === 1 ? b[0] : ''; return item; };
  // What is in storage may be damaged, or written by another version: keep what makes sense, and never throw.
  const clean = v => ({ v: 1, items: list(isObj(v) ? v.items : []).filter(i => i.id && i.name).map(cleanItem).filter((x, i, a) => a.findIndex(y => y.id === x.id) === i).slice(0, ITEMS),
    cooked: list(isObj(v) ? v.cooked : []).filter(c => c.id).map(c => ({ id: String(c.id), missing: (Array.isArray(c.missing) ? c.missing : []).map(l => text(l, 200)), back: !!c.back })).slice(-COOKED) });
  // Always the latest: another tab may have changed the stock before its event has come here.
  function data() {
    let raw = seen;
    try { if (kept) raw = localStorage.getItem(KEY); } catch (_) { keeping(false); }
    if (cache && raw === seen) return cache;
    let v = null;
    try { v = JSON.parse(raw); } catch (_) {}
    seen = raw;
    return cache = clean(v);
  }
  function save() {
    const d = cache;                                         // every change begins with data()
    let done = false;
    for (const most of [USES, 12]) {                        // no room: old uses go first
      const v = { ...d, items: d.items.map(i => ({ ...i, uses: i.uses.slice(-most), other: i.other.slice(-most) })) };
      try { const raw = JSON.stringify(v); localStorage.setItem(KEY, raw); seen = raw; done = true; break; } catch (_) {}
    }
    keeping(done);                                           // if nothing helped, memory still has everything, until the page is closed
    changed();
  }
  const changed = () => window.dispatchEvent(new CustomEvent('c-stock'));
  function keeping(yes) {
    if (kept === yes) return;
    kept = yes; window.dispatchEvent(new CustomEvent('c-stock-kept', { detail: yes }));
  }
  // Whether the cook has ever seen the inventory, apart from what is in it: an empty kitchen can be new, or emptied on purpose.
  const wasSeen = () => { try { return met || localStorage.getItem(KEY + '-seen') === '1'; } catch (_) { return met; } };
  const nowSeen = () => { met = true; try { localStorage.setItem(KEY + '-seen', '1'); } catch (_) {} };
  try { localStorage.setItem(KEY + '-try', '1'); localStorage.removeItem(KEY + '-try'); } catch (_) { kept = false; try { seen = localStorage.getItem(KEY); } catch (_) {} }
  window.addEventListener('storage', e => { if (e.key === null || e.key === KEY) changed(); });
  window.addEventListener('c-record', e => { if (e.detail === null) api.clear(true); });     // "Delete my history" in Profile

  // ---- one product ----
  const sum = (l, f) => round(l.reduce((n, x) => n + f(x), 0));
  const past = p => !!p.expires && daysTo(p.expires) < 0;
  const good = item => item.packs.filter(p => p.left > 0 && !past(p));
  // The last good day of a pack: the printed date, or sooner when it is open and does not keep ("opened" says that this was the reason)
  function end(item, p) {
    const k = kindOf(item), open = p.opened && k && k.open ? plus(p.opened, k.open) : '';
    if (!p.expires && !open && k && k.keep && ['vegetables', 'fruits'].includes(item.cat)) return { on: '', opened: false, keeps: plus(p.added, k.keep) < today() ? today() : plus(p.added, k.keep) };   // nothing is printed on a tomato
    return open && (!p.expires || open < p.expires) && !past(p) ? { on: open < today() ? today() : open, opened: true } : { on: p.expires, opened: false };
  }
  const first = item => (a, b) => (end(item, a).on || '9') < (end(item, b).on || '9') ? -1 : (end(item, a).on || '9') > (end(item, b).on || '9') ? 1 : a.added < b.added ? -1 : 1;
  const inOrder = item => [...item.packs.filter(p => p.left > 0)].sort((a, b) => past(a) - past(b) || first(item)(a, b));       // a pack past its date only when nothing else is left
  // What goes in a week. Meals cooked without the app are not recorded, so what is recorded is the least that is used: the larger of that and of what
  // such a family usually uses. When the cook has corrected a pack or finished one by hand, we know what really went until that day.
  function pace(item) {
    const now = Date.now(), all = [...item.uses, ...item.other].filter(u => u.qty > 0 && u.at <= now && now - u.at < 90 * DAY).sort((a, b) => a.at - b.at);
    let recorded = 0, counted = 0;
    const dishes = all.filter(u => item.uses.includes(u)), last = dishes.length - 1;
    if (last >= 2 && dishes[last].at - dishes[0].at >= 7 * DAY - 36e5) {
      const from = dishes[0].at, gap = (dishes[last].at - from) / last;
      recorded = sum(dishes, u => u.qty) / ((now - from + gap) / DAY) * 7;
    }
    const hand = all.filter(u => item.other.includes(u)), until = hand.length ? hand[hand.length - 1].at : 0;
    if (until) {
      const added = item.packs.filter(p => hand.some(u => u.packs.some(t => t.id === p.id))).map(p => startOf(p.added)), cut = Math.max(item.uses.length, item.other.length) >= USES || !added.length;
      const from = Math.max(cut ? all[0].at : 0, Math.min(...added, until), now - 90 * DAY);
      if (until - from >= 5 * DAY) counted = sum(all.filter(u => u.at >= from && u.at <= until), u => u.qty) / ((until - from) / DAY) * 7;
    }
    if (counted) return recorded > counted ? { perWeek: recorded, sure: 'uses' } : { perWeek: counted, sure: item.sample ? 'uses' : 'counted' };      // nobody corrected the example
    const k = kindOf(item), week = k && convert(k, k.week, k.unit, item.unit) || 0;
    return recorded > week ? { perWeek: recorded, sure: 'uses' } : { perWeek: week, sure: week ? 'usual' : '' };
  }
  const startOf = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)).getTime();
  // Takes from the packs in order, never more than there is. Says what came from where.
  function take(item, qty) {
    const packs = [];
    for (const p of inOrder(item)) {
      const n = round(Math.min(p.left, qty));
      if (n <= 0) break;
      p.left = round(p.left - n); qty = round(qty - n);
      if (!p.opened) p.opened = today();
      packs.push({ id: p.id, qty: n, ...(past(p) && { past: true }) });
    }
    return packs;
  }
  const holds = (item, unit) => convert(kindOf(item), 1, unit, item.unit) !== null;
  function giveBack(item, uses) {
    for (const u of uses) for (const t of u.packs) {
      const p = item.packs.find(x => x.id === t.id);
      if (!p) continue;
      p.left = round(Math.min(p.size, p.left + t.qty));
      if (p.left === p.size) delete p.opened;
    }
  }
  // Two products of one kind, such as raw and boiled rice: the one whose own words were said. A special one is not taken for the plain thing.
  const SPECIAL = new Set(words('instant raw brown red black white baby sweet flavoured masala roasted organic boiled parboiled powdered low skimmed sour green greek hung'));
  const SORT = new Set([...SPECIAL, ...words('sona masoori ponni kolam seeraga samba toned full cream double cow buffalo salted unsalted sunflower soyabean soybean bran vegetable ' +
    'mozzarella cheddar alphonso robusta elaichi multigrain thick thin cubes slices whole split king mosambi kinnow')]);
  const sort = (s, kind) => { const k = new Set(words(kind)); return new Set(words(s).filter(w => SORT.has(w) && !k.has(w))); };
  function fits(item, said) {
    const asked = new Set(said), own = [...sort(item.name, item.kind)];
    return own.filter(w => asked.has(w)).length * 2 - (own.some(w => SPECIAL.has(w) && !asked.has(w)) ? 1 : 0);
  }
  const soonest = item => inOrder(item).map(p => end(item, p).on || '9')[0] || '9';
  function alike(name, cat) {
    name = plainName(name);
    const said = words(name), k = product(name, cat), own = i => words(i.name).join(' ') === said.join(' ');
    return !said.length ? [] : data().items.map((i, n) => ({ i, n, own: own(i), fit: fits(i, said) })).filter(x => x.own || k && x.i.kind === k.name)
      .sort((a, b) => b.own - a.own || b.fit - a.fit || a.n - b.n).map(x => x.i);
  }
  // The best match for a line among what is in the house: the thing itself, then what a cook takes instead.
  function choose(kinds, g, line) {
    const items = data().items, seen = [], said = words(line);
    for (const swap of [false, true]) for (const k of kinds) for (const name of swap ? k.or || [] : [k.name]) {
      for (const item of items) if (k.name ? item.kind === name : !item.kind && ` ${k.said}`.endsWith(' ' + words(item.name).join(' '))) {
        const p = BY.get(name) || null, q = want(item, p, k, g), left = api.left(item);
        if (q !== null) seen.push({ got: [item, p, k], some: left > 0, fit: fits(item, said), enough: q > 0 && left >= q, swap, on: soonest(item) });
      }
    }
    seen.sort((a, b) => b.some - a.some || b.fit - a.fit || b.enough - a.enough || a.swap - b.swap || (a.got[2] === b.got[2] ? a.on < b.on ? -1 : a.on > b.on ? 1 : 0 : 0));
    return seen.length ? seen[0].got : null;
  }
  // Grams of what the recipe says, in the unit of what is in the house. Ten shallots taken from the onions weigh the same as ten shallots.
  function want(item, p, k, g) {
    if (!p) return item.unit === 'pc' ? k.count || 1 : g || 10;
    const q = fromGrams(p, g, item.unit);
    return q === null ? null : item.unit === 'pc' ? Math.max(.05, Math.round(q * 20) / 20) : q >= 10 ? Math.round(q) : q >= 1 ? Math.round(q * 10) / 10 : Math.round(q * 100) / 100;
  }

  function empty(id, packId, thrown) {
    const item = api.get(id), p = item && item.packs.find(x => x.id === packId);
    if (!p || !p.left) return null;
    const qty = p.left, at = Date.now();
    p.left = 0;
    if (thrown) p.thrown = round((p.thrown || 0) + qty); else item.other.push({ at, qty, dish: '', packs: [{ id: packId, qty }] });
    oneBrand(item); save();
    return { id, pack: packId, qty, at, thrown };
  }

  const api = {
    CATS, FOOD,
    all: () => data().items.slice(),
    inCat: key => data().items.filter(i => i.cat === key),
    get: id => data().items.find(i => i.id === id) || null,
    // false when the browser does not store the stock: it is full or blocked, and closing the page loses the changes. Event: c-stock-kept
    get kept() { return kept; },
    // Call it when the inventory is opened. The first time it brings the example kitchen, beside whatever the cook already has.
    get opened() { return wasSeen(); },
    begin() { if (wasSeen()) { this.renew(); return false; } nowSeen(); this.example(); return true; },
    // The kitchen that is there from the start lives in the present: on a new day its milk is again of these days, and not long past its date.
    // What the cook added stays, and a kitchen that was cleared stays empty.
    renew() {
      let made = ''; try { made = localStorage.getItem(KEY + '-made'); } catch (_) { return; }
      if (made !== MADE() && this.isExample()) this.example();
    },
    left: item => sum(item.packs, p => p.left),
    used: item => sum(item.packs, p => p.size - p.left - (p.thrown || 0)),       // of all packs that are remembered, finished ones too
    // The word for one of an item counted in pieces: coriander comes in bunches
    piece: item => item && item.unit === 'pc' && (item.bunch || kindOf(item)?.bunch) ? 'bunch' : 'pc',
    show(qty, unit, item) {                                  // with the item, the unit can also be 'bunch'
      const n = Math.max(0, Number(qty) || 0), to = (x, d) => Number(x.toFixed(d));
      if (unit === 'pc') return { n: to(n, n < 1 ? 2 : 1), unit: item ? this.piece(item) : unit };
      if (to(n, 0) >= 1000) return { n: to(n / 1000, 2), unit: unit === 'ml' ? 'l' : 'kg' };
      return { n: to(n, n >= 10 ? 0 : n >= 1 ? 1 : 2), unit };
    },
    // days: to the first date among the packs with something left; null if none has a date. opened: that date counts from the day the pack was opened.
    state(item) {
      const left = this.left(item), full = item.packs.filter(p => p.left > 0), dated = full.map(p => end(item, p)).filter(e => e.on).sort((a, b) => a.on < b.on ? -1 : 1);
      const days = dated.length ? daysTo(dated[0].on) : null, out = !left && item.packs.some(p => p.size > 0);
      const { perWeek } = pace(item), size = item.packs.length ? item.packs[item.packs.length - 1].size : 0, fine = sum(good(item), p => p.left);
      // Milk is bought every other day, so "under four days" would always be true for it: then it is a third of the time between two purchases.
      const few = perWeek && size ? Math.min(4, size / perWeek * 7 / 3) : 0;
      return { days, expired: full.some(past), soon: days !== null && days >= 0 && days <= (FRESH.includes(item.cat) ? 4 : 7), opened: !!dated.length && dated[0].opened,
        low: !out && size > 0 && (fine < size / 5 || !!few && fine / perWeek * 7 < few), out };
    },
    // How long it will last, pack after pack. ends: 'use' if it is used up by then, 'expiry' if the date comes first, 'keeps' if fresh food without a date will not stay good.
    lasts(item) {
      const { perWeek, sure } = pace(item), packs = good(item).sort(first(item));
      if (!packs.length) return { perWeek: round(perWeek), days: 0, until: '', sure: this.left(item) ? '' : sure, ends: 'use' };
      if (!perWeek) return { perWeek: 0, days: null, until: '', sure: '', ends: '' };
      let days = 0, ends = 'use';
      for (const p of packs) {
        const e = end(item, p), on = e.on || e.keeps, most = on ? daysTo(on) : Infinity, need = days + p.left / perWeek * 7;
        ends = need <= most ? 'use' : e.on ? 'expiry' : 'keeps'; days = Math.max(days, Math.min(need, most));
      }
      days = Math.min(Math.floor(days), 3650);
      return { perWeek: round(perWeek), days, until: today(days), sure, ends };
    },
    // What it is called on the page: a product's own name in the language of the cook, and what somebody typed or scanned as it is.
    label: item => item.name === item.kind && typeof S === 'object' && S.t?.names?.[item.kind] || item.name,
    find: (name, cat) => alike(name, cat)[0] || null,
    asked,
    // The cook's products of the same kind, the best match first
    alike: (name, cat) => alike(name, cat),
    // Where add() would put it: {item, sure}, or null. Not sure when it may be another sort, such as raw rice beside boiled rice.
    match({ name, cat, unit, size } = {}) {
      const u = plainUnit(unit, size, product(name, cat)).unit, item = alike(name, cat).find(i => holds(i, u));
      if (!item) return null;
      const a = sort(name, item.kind), b = sort(item.name, item.kind), differ = [...a].filter(w => !b.has(w)).concat([...b].filter(w => !a.has(w)));
      return { item, sure: !differ.length || !(a.size && b.size) && !differ.some(w => SPECIAL.has(w)) };
    },
    brands: item => brandsOf(item).filter(Boolean),
    // What is usual for a product, to fill in a form, or null for one we do not know. piece: 'bunch' or 'pc' if people buy it so, else ''.
    usual(name, cat) {
      const k = product(name, cat);
      return k && { name: k.name, cat: k.cat, unit: k.unit, size: k.size, days: k.keep, piece: k.bunch ? 'bunch' : k.unit === 'pc' || k.pc >= 40 ? 'pc' : '' };
    },
    // Which entries to ask about before they are added, because few kitchens have them: [{field, why}]
    odd({ name, cat, unit, size, made, expires } = {}) {
      const out = [], k = product(name, cat), u = plainUnit(unit, size, k), usual = k && convert(k, k.size, k.unit, u.unit), now = today();
      const ask = (field, why) => out.push({ field, why });
      if (!(u.size > 0)) ask('size', 'none');
      else if (u.size > (usual ? Math.max(usual * 10, u.unit === 'pc' ? 30 : 0) : u.unit === 'pc' ? 200 : 25000)) ask('size', 'large');
      else if (u.size < (usual && u.unit !== 'pc' ? usual / 50 : .1)) ask('size', 'small');
      made = day(made); expires = day(expires);
      if (made && made > now) ask('made', 'future'); else if (made && made < plus(now, -1830)) ask('made', 'old');
      if (made && expires && expires < made) ask('expires', 'order'); else if (expires && expires > plus(now, 3660)) ask('expires', 'far');
      return out;
    },

    // Goes to what match() gives, or to the item with the id in `to`. With `separate` it is always a product of its own.
    add({ name, brand, cat, unit, size, made, expires, food, separate, to } = {}) {
      name = plainName(name); const items = data().items, k = product(name, cat), bunch = unit === 'bunch';
      ({ unit, size } = plainUnit(unit, size, k));
      let item = separate ? null : to ? items.find(i => i.id === to && holds(i, unit)) : alike(name, cat).find(i => holds(i, unit));
      const isNew = !item || item.sample;
      if (!item) {
        item = cleanItem({ id: newId(), name: text(name, 80) || k?.name || '?', cat: CATS.some(c => c.key === cat) ? cat : k?.cat, unit, kind: k?.name, bunch: bunch && !k?.bunch });
        items.unshift(item);
      } else if (item.sample) Object.assign(item, { sample: false, packs: [], uses: [], other: [] });       // the cook's own takes the place of the example
      const had = amountOf(convert(kindOf(item), amountOf(size), unit, item.unit));
      item.packs.push(cleanPack({ size: had, left: had, made, expires, brand, food }));
      while (item.packs.length > PACKS) item.packs.splice(Math.max(0, item.packs.findIndex(p => !p.left)), 1);
      oneBrand(item); save();
      return { item, isNew };
    },
    change(id, patch) {
      const i = data().items.findIndex(x => x.id === id), old = data().items[i];
      if (!old || !isObj(patch)) return null;
      if (patch.name != null) patch = { ...patch, name: plainName(patch.name) };
      const next = cleanItem({ ...old, ...Object.fromEntries(['name', 'cat', 'unit'].filter(k => patch[k] != null).map(k => [k, patch[k]])) });
      if (!next.name) next.name = old.name;
      // A name in another script is a translation of the same thing. Any other new name may be another product.
      if (next.name !== old.name && /^[\x20-\x7e]+$/.test(next.name)) next.kind = product(next.name, next.cat)?.name || '';
      const all = brandsOf(old);
      Object.assign(old, next, { packs: old.packs, uses: old.uses, other: old.other });
      if (patch.brand != null && all.length === 1) for (const p of old.packs) if (p.brand === all[0]) p.brand = text(patch.brand, 60);
      oneBrand(old); save();
      return old;
    },
    // Only the fields in the patch change. null as the patch takes the pack away.
    changePack(id, packId, patch) {
      const item = this.get(id), p = item && item.packs.find(x => x.id === packId);
      if (!p) return null;
      if (patch === null) { item.packs = item.packs.filter(x => x !== p); oneBrand(item); save(); return item; }
      const old = { left: p.left, size: p.size }, byHand = u => u.packs.some(t => t.id === p.id);
      if ('size' in patch) {                                 // the pack was typed wrongly: what was used stays used, and the difference was never there
        p.size = amountOf(patch.size); p.left = round(p.size - (old.size - old.left));
        if (p.left < 0) {                                    // more is noted as used than the pack held: the corrections by hand were the same mistake
          const byDishes = sum(item.uses, u => sum(u.packs.filter(t => t.id === p.id), t => t.qty));
          item.other = item.other.filter(u => !byHand(u)); p.left = Math.max(0, Math.min(old.left, round(p.size - byDishes)));
        }
      }
      if ('food' in patch) { const food = cleanFood(patch.food); if (food) p.food = food; else delete p.food; }
      if ('left' in patch && !('size' in patch && Number(patch.left) === old.left && old.left > p.size)) {
        const was = p.left;
        p.left = amountOf(patch.left); p.size = Math.max(p.size, p.left);
        const less = round(was - p.left);
        // Less than we thought: it was used without the app. Not on the day it was added: then it was simply not full.
        if (less > .1 && p.added < today()) item.other.push({ at: Date.now(), qty: less, dish: '', packs: [{ id: p.id, qty: less }] });
        for (let more = -less; more > 0;) {                  // a correction upwards takes back earlier corrections
          const n = item.other.findLastIndex(byHand);
          if (n < 0) break;
          const u = item.other[n], back = Math.min(more, u.qty);
          u.qty = u.packs[0].qty = round(u.qty - back); more = round(more - back);
          if (!u.qty) item.other.splice(n, 1);
        }
        if (less > .1 && !p.opened && p.left) p.opened = today();
        if (less < 0) delete p.thrown;
      }
      if (p.left === p.size) delete p.opened;
      for (const k of ['made', 'expires']) if (k in patch) p[k] = day(patch[k]);
      if ('brand' in patch) p.brand = text(patch.brand, 60);
      oneBrand(item); save();
      return item;
    },
    // The pack is used up, without the app (finish), or was thrown away and so was not used (discard). putBack(what they return) undoes it.
    finish(id, packId) { return empty(id, packId, false); },
    discard(id, packId) { return empty(id, packId, true); },
    putBack(was) {
      const item = isObj(was) && this.get(was.id), p = item && item.packs.find(x => x.id === was.pack);
      if (!p || was.done) return false;
      was.done = true;
      p.left = round(Math.min(p.size, p.left + was.qty));
      if (was.thrown) { p.thrown = round((p.thrown || 0) - was.qty); if (p.thrown <= 0) delete p.thrown; }
      else item.other = item.other.filter(u => !(u.at === was.at && u.packs.some(t => t.id === was.pack)));
      if (p.left === p.size) delete p.opened;
      oneBrand(item); save();
      return true;
    },
    remove(id) {
      const items = data().items, i = items.findIndex(x => x.id === id);
      if (i < 0) return null;
      const [item] = items.splice(i, 1);
      save();
      return { ...JSON.parse(JSON.stringify(item)), place: i };
    },
    restore(copy) {
      if (!isObj(copy) || !copy.id || !copy.name || this.get(copy.id)) return;
      data().items.splice(Math.min(Number(copy.place) || 0, data().items.length), 0, cleanItem(copy)); save();
    },

    needs(recipe) {
      const out = [], asked = new Map();
      for (const line of recipe && Array.isArray(recipe.ingredients) ? recipe.ingredients : []) {
        let parts = read(line);
        // Few kitchens buy ginger garlic paste: then it is made from both
        parts = parts.flatMap(p => p.names[0].name === 'Ginger garlic paste' && !choose(p.names, p.g) && (choose([BY.get('Ginger')], 1) || choose([BY.get('Garlic')], 1))
          ? ['Ginger', 'Garlic'].map(n => ({ names: [BY.get(n)], g: p.g / 2 })) : [p]);
        for (const { names: kinds, g } of parts) {
          const got = choose(kinds, g, line), k = kinds[0];
          if (!got) { const p = k.name ? k : null; out.push({ line, item: null, qty: p ? want({ unit: p.unit }, p, k, g) : 0, unit: p ? p.unit : 'g', enough: false, name: k.name || k.said }); continue; }
          const [item, p, kk] = got, qty = want(item, p, kk, g), before = asked.get(item) || 0;
          asked.set(item, before + qty);
          out.push({ line, item, qty, unit: item.unit, enough: sum(good(item), x => x.left) + 1e-6 >= before + qty, name: item.name });
        }
      }
      return out;
    },
    cook(recipe, chatId) {
      const d = data(), id = String(chatId || newId()), before = d.cooked.find(c => c.id === id);
      if (before) {                                          // the same dish again, such as after the page was drawn once more: nothing is taken twice
        const taken = before.back ? [] : d.items.flatMap(item => { const u = item.uses.filter(x => x.chat === id); return u.length ? [{ item, qty: sum(u, x => x.qty), ...(u.some(x => x.past) && { past: true }) }] : []; });
        return { id, taken, missing: before.back ? [] : before.missing.slice() };
      }
      const taken = new Map(), missing = [], at = Date.now();
      for (const n of this.needs(recipe)) {
        const packs = n.item ? take(n.item, n.qty) : [];
        if (packs.length) taken.set(n.item, [...(taken.get(n.item) || []), ...packs]); else if (!missing.includes(n.line)) missing.push(n.line);
      }
      for (const [item, all] of taken) {
        const packs = [...new Set(all.map(p => p.id))].map(pid => ({ id: pid, qty: sum(all.filter(p => p.id === pid), p => p.qty) }));
        item.uses.push({ at, qty: sum(packs, p => p.qty), dish: text(recipe.id || recipe.name, 200), chat: id, packs, ...(all.some(p => p.past) && { past: true }) });
      }
      d.cooked.push({ id, missing, back: false }); d.cooked = d.cooked.slice(-COOKED);
      save();
      return { id, missing,
        taken: [...taken.keys()].map(item => { const u = item.uses[item.uses.length - 1]; return { item, qty: u.qty, ...(u.past && { past: true }) }; }) };      // past: some of it was past its date
    },
    undo(chatId) {
      const d = data(), c = d.cooked.find(x => x.id === String(chatId));
      if (!c || c.back) return false;
      for (const item of d.items) { giveBack(item, item.uses.filter(u => u.chat === c.id)); item.uses = item.uses.filter(u => u.chat !== c.id); }
      c.back = true; save();
      return true;
    },

    isExample: () => data().items.some(i => i.sample),
    // Takes away the example and keeps what the cook added. If there is no example, or with true, everything goes.
    // What it gives back is for unclear().
    clear(everything) {
      const d = data();
      if (everything || !this.isExample()) {
        if (d.items.length) nowSeen();                       // so that the example does not come back by itself
        cache = clean(null); seen = null;
        try { localStorage.removeItem(KEY); } catch (_) {}
        return changed();
      }
      const was = d.items; d.items = was.filter(i => !i.sample); save();
      return was;
    },
    // Brings back what clear() took away, as it was and where it stood, not a new example. What the cook has added or removed since stays so.
    unclear(was) {
      const d = data(), now = new Map(d.items.map(i => [i.id, i])), had = new Set(was.map(i => i.id)), later = d.items.filter(i => !had.has(i.id)), kinds = new Set(later.map(i => i.kind));
      nowSeen(); d.items = [...was.filter(i => now.has(i.id) || (i.sample && !kinds.has(i.kind))).map(i => now.get(i.id) || i), ...later]; save();
    },
    example() {
      const d = data(), have = new Set(d.items.filter(i => !i.sample).map(i => i.kind));
      nowSeen();
      try { localStorage.setItem(KEY + '-made', MADE()); } catch (_) {}
      d.items = [...d.items.filter(i => !i.sample), ...EXAMPLE.filter(([name]) => !have.has(name)).map(sampleItem)];
      save();
    }
  };

  // ---- the kitchen that is there from the start, for the demo: what a family of four might have. The app treats it like any other ----
  const MADE = () => today() + ' 2';                            // the number changes with the list below
  // name, then for each pack: size, left, made (days ago), good for (days from today), bought (days ago). null: no date on it.
  const EXAMPLE = [
    ["Turmeric powder", [200, 120, 95, 270, 31]], ["Red chilli powder", [200, 60, 80, 190, 38]], ["Kashmiri chilli powder", [100, 72, 70, 200, 40]],
    ["Coriander powder", [200, 30, 75, 195, 36]], ["Cumin seeds", [100, 45, 60, 305, 26]], ["Mustard seeds", [100, 55, 90, 275, 30]], ["Garam masala", [100, 64, 110, 160, 42]],
    ["Hing", [50, 38, 120, 420, 60]], ["Cardamom", [50, 31, 100, 265, 45]], ["Black pepper", [100, 62, 85, 330, 34]],
    ["Toor dal", [1000, 0, 90, 150, 40], [1000, 640, 35, 205, 12]], ["Moong dal", [500, 180, 60, 180, 29]], ["Urad dal", [500, 260, 50, 190, 24]],
    ["Chickpeas", [500, 210, 85, 215, 33]], ["Rajma", [500, 330, 100, 200, 35]], ["Chana dal", [500, 340, 70, 185, 27]],
    ["Rice", [5000, 2150, 45, 320, 17]], ["Basmati rice", [1000, 370, 120, 420, 28]], ["Atta", [5000, 1200, 20, 70, 12]], ["Rava", [500, 160, 40, 80, 27]],
    ["Besan", [500, 280, 65, 5, 30]], ["Poha", [500, 230, 50, 130, 25]], ["Dosa batter", [1000, 350, 7, -2, 6]], ["Maida", [500, 310, 45, 75, 21]],
    ["Milk", [1000, 0, 2, 0, 2], [1000, 1000, 0, 3, 0]], ["Curd", [400, 0, 8, 2, 6], [400, 400, 2, 8, 1]], ["Paneer", [200, 0, 14, -2, 12], [200, 200, 5, 7, 3]],
    ["Butter", [500, 210, 60, 120, 27]], ["Fresh cream", [250, 160, 8, 2, 6]],
    ["Onions", [2000, 1150, null, 18, 8]], ["Tomatoes", [1000, 420, null, 4, 5]], ["Potatoes", [2000, 1300, null, 19, 9]], ["Ginger", [200, 110, null, 10, 9]],
    ["Garlic", [250, 160, null, 30, 11]], ["Green chillies", [100, 15, null, -1, 5]], ["Coriander leaves", [100, 35, null, 1, 4]], ["Okra", [500, 0, null, -1, 6]],
    ["Lemons", [6, 3, null, 9, 8]], ["Green peas", [500, 290, 60, 110, 20]], ["Carrots", [500, 360, null, 9, 4]], ["Capsicum", [250, 250, null, 6, 2]], ["Curry leaves", [25, 14, null, 7, 4]],
    ["Bananas", [12, 5, null, 3, 2]], ["Apples", [1000, 620, null, 12, 6]], ["Pomegranate", [500, 500, null, 14, 3]],
    ["Cooking oil", [1000, 0, 80, 190, 23], [1000, 780, 40, 230, 3]], ["Ghee", [500, 190, 45, 225, 30]], ["Mustard oil", [500, 340, 70, 200, 35]],
    ["Cashews", [250, 110, 60, 90, 30]], ["Almonds", [250, 140, 75, 105, 28]], ["Raisins", [250, 185, 90, 180, 34]], ["Peanuts", [500, 60, 70, 50, 30]],
    ["Tea leaves", [500, 190, 60, 305, 22]], ["Sugar", [1000, 380, 100, 620, 8]], ["Salt", [1000, 560, 150, 580, 15]], ["Coffee powder", [200, 85, 40, 140, 16]],
    ["Instant noodles", [280, 140, 75, 165, 25]], ["Bread", [400, 260, 3, 2, 3]], ["Biscuits", [250, 125, 40, 140, 11]]
  ];
  // The same lines as the recipes in app/recipes_data.py (the tests compare them), so that the example has used what these dishes need.
  const COOKED_DISHES = {
    "tea": ["1 cup water", "half cup milk", "2 tsp tea leaves", "2 tsp sugar"],
    "poha": ["2 cups thick poha", "2 onions, chopped", "3 tbsp peanuts", "half tsp mustard seeds", "2 green chillies, chopped", "8 curry leaves", "half tsp turmeric", "1 tsp sugar", "three quarters tsp salt", "2 tbsp oil", "half a lemon", "coriander leaves"],
    "upma": ["1 cup rava", "2 and a half cups water", "1 onion", "2 tbsp oil", "1 tsp mustard seeds", "1 tsp urad dal", "1 tsp chana dal", "1 tsp grated ginger", "2 green chillies, slit", "10 curry leaves", "1 tsp salt"],
    "jeera-rice": ["1 cup basmati rice, soaked for 20 minutes and drained", "2 cups water", "2 tsp cumin", "2 tbsp ghee", "1 tsp salt"],
    "dal-tadka": ["2 cups cooked toor dal, boiled until soft (about three quarters cup dry)", "half cup water", "half tsp turmeric", "1 tsp salt", "2 tbsp ghee", "1 onion, chopped", "1 tomato, chopped", "1 tsp ginger, finely chopped", "half tsp chilli powder", "half tsp cumin", "5 cloves garlic, sliced", "2 dried red chillies", "a pinch of hing"],
    "aloo-gobi": ["2 potatoes, in 2 cm cubes", "1 small cauliflower (about 300 g), in florets, washed and dried", "3 tbsp oil", "1 tsp cumin", "1 tsp ginger, finely chopped", "1 green chilli, chopped", "half tsp turmeric", "half tsp chilli powder", "1 tsp coriander powder", "1 tsp salt", "1 tbsp water", "quarter tsp garam masala", "half tsp amchur", "coriander leaves"],
    "bhindi-fry": ["250 g okra, washed, dried fully and sliced", "3 tbsp oil", "1 onion, sliced", "half tsp turmeric", "half tsp chilli powder", "half tsp coriander powder", "half tsp amchur", "half tsp salt"],
    "khichdi": ["half cup rice, soaked for 30 minutes with the dal and drained", "half cup moong dal", "4 cups water, and a little extra hot water", "2 tbsp ghee", "half tsp cumin", "a pinch of hing", "quarter tsp turmeric", "1 tsp salt"],
    "chana-masala": ["2 cups boiled chickpeas, soaked overnight and boiled until soft (about three quarters cup dry)", "3 tbsp oil", "1 tsp cumin", "1 onion, finely chopped", "1 tbsp ginger garlic paste", "2 tomatoes, finely chopped", "quarter tsp turmeric", "1 tsp chilli powder", "2 tsp chana masala powder", "1 tsp salt", "1 cup water", "half tsp amchur", "coriander leaves"],
    "paneer-butter-masala": ["200 g paneer, cubed", "4 ripe tomatoes, chopped", "1 onion, chopped", "15 cashews", "2 tbsp butter", "1 tbsp oil", "1 tbsp ginger garlic paste", "2 green cardamoms", "1 bay leaf", "1 tsp Kashmiri chilli powder", "half tsp garam masala", "1 tsp kasuri methi, crushed", "1 tsp sugar", "3 tbsp cream", "1 cup water", "1 tsp salt"],
    "curd-rice": ["1 cup soft cooked rice", "1 cup fresh curd", "quarter cup milk, boiled and cooled", "half tsp salt", "1 tbsp oil", "half tsp mustard seeds", "half tsp urad dal", "1 green chilli, chopped", "10 curry leaves", "a pinch of hing"],
    "vegetable-maggi": ["2 packets instant noodles, with their masala sachets", "1 onion, chopped", "1 tomato, chopped", "quarter cup green peas, boiled or thawed", "2 cups water", "1 tbsp oil"]
  };
  // days ago: dishes, morning first
  const DIARY = { 1: ['tea', 'poha', 'dal-tadka'], 2: ['tea', 'curd-rice'], 3: ['tea', 'aloo-gobi'], 4: ['tea', 'upma', 'jeera-rice', 'paneer-butter-masala'], 5: ['tea', 'bhindi-fry'],
    6: ['tea', 'khichdi'], 7: ['poha', 'dal-tadka'], 8: ['tea', 'chana-masala'], 10: ['tea', 'jeera-rice', 'dal-tadka'], 12: ['upma', 'paneer-butter-masala'], 14: ['tea', 'aloo-gobi'],
    16: ['poha', 'khichdi'], 18: ['tea', 'vegetable-maggi'], 20: ['dal-tadka'], 21: ['upma', 'chana-masala'], 24: ['poha', 'jeera-rice'], 26: ['khichdi'] };
  const HOUR = { tea: 7, poha: 8, upma: 8 };

  function sampleItem([name, ...rows]) {
    const p = BY.get(name), item = cleanItem({ id: 'example-' + words(name).join('-'), name, cat: p.cat, unit: p.unit, kind: name, sample: true });
    const when = (days, hour) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - days, hour, 15).getTime(); };
    const cooked = Object.entries(DIARY).flatMap(([ago, dishes]) => dishes.map((dish, n) => {
      const g = sum(COOKED_DISHES[dish].flatMap(read).flatMap(x => x.names[0].name === 'Ginger garlic paste' ? ['Ginger', 'Garlic'].map(n => ({ names: [BY.get(n)], g: x.g / 2 })) : [x])
        .filter(x => x.names[0] === p), x => x.g);
      return { ago: +ago, dish, at: when(+ago, HOUR[dish] || 13 + n * 3), qty: g ? want(item, p, p, g) : 0 };
    })).filter(c => c.qty);
    rows.forEach(([size, left, made, expires, bought], i) => {
      const pack = cleanPack({ id: item.id + '-' + i, size, left, made: made === null ? '' : today(-made), expires: today(expires), added: today(-bought) }), to = rows[i + 1] ? rows[i + 1][4] : 0;
      let rest = size - left;
      item.packs.push(pack);
      for (const c of cooked) {                              // the latest first: what the dishes took from this pack
        if (c.ago > bought || c.ago < to || !c.qty || c.qty > rest) continue;
        item.uses.push({ at: c.at, qty: c.qty, dish: c.dish, packs: [{ id: pack.id, qty: c.qty }] }); rest = round(rest - c.qty); c.qty = 0;
      }
      const times = Math.max(1, Math.floor((bought - to) / 3));                        // the rest went into other meals
      if (rest > 0) for (let n = 0; n < times; n++) item.other.push({ at: when(Math.max(to, 1) + n * 3, 19), qty: round(rest / times), dish: '', packs: [{ id: pack.id, qty: round(rest / times) }] });
      if (left < size && left) pack.opened = today(-Math.max(1, Math.min(bought, 2)));
    });
    for (const k of ['uses', 'other']) item[k].sort((a, b) => a.at - b.at);
    return item;
  }

  return api;
})();
