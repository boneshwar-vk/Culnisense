# Culnisense: plan for the new workspace UI

Status: built. Written as a plan on 26 December 2026. Changed since then, on 27 December, at the owner's wish: the home page opens with
eight tagged dish photos (South, North, Jain and so on), there are 40 dishes and cooks' reviews, New chat is a page of its own, and the
home page can be black ice (the default) or ivory. Where this text and the app differ, the app is right.

The pictures are drawings at real screen sizes with sample text, not screenshots of a working app. The curry is a stand-in
until your paneer butter masala photo arrives.

## 1. What you asked for, and where it is

| You asked for | Where it goes |
|---|---|
| Landing page later; "Try now" opens the app | Section 10, stage 4 |
| Home page with recipes and plans, arranged like thewoksoflife.com, menu at the left | Section 3 |
| Left: New chat, Search, Profile, Saved, BYOM, then dish history, then Sarvam credits | Section 4 |
| Right: Share, then images, documents, YouTube videos | Section 5 |
| Centre: dish picture (later 3D), voice animation, last two messages | Section 6 |
| Voice: keep the signal animation the app already has | Section 6 |
| Only black ice and ivory; orange only in the paneer picture | Section 7 |
| Less like an AI-made web app | Section 7 |

Still true from before: neumorphism, Laila (Tiro Devanagari in settings), olive and butter as a second palette, every word
from `strings.json` and translated, no framework.

## 2. The big decisions

Four experts reviewed a first draft without seeing each other's answers. Where they disagreed, I drew the screens and measured.

1. **The current step sits inside the dish box, next to the picture.** You did not say where the step goes. Three of the four
   experts warned against using "the last bot message": one question such as "can I use oil?" would push the step off the
   screen. There are still exactly three centre panels.
2. **The camera is a small window on the dish picture.** A tap swaps the two. It grows by itself when the app cannot see
   clearly, and during a warning.
3. **Side panels fold while cooking on a small laptop.** Below 1360 px wide they become narrow strips when cooking starts, so
   the step can be 40 px and readable from a metre. On a wider screen they stay open. One tap opens them again.
4. **A pan warning turns the whole centre ivory.** Without orange it needs something as strong. No other screen may use a
   large ivory area, so it cannot be mistaken.
5. **The camera and a playing video keep their real colours.** The cook judges "golden" by colour. Still pictures of other
   dishes are toned to black ice and ivory, so the paneer is the only coloured food on the page.
6. **Sarvam credits are a careful estimate.** I found no documented way to read an account balance. See section 8.

## 3. Home

![Home](ui-plan/home.png)

I could not open thewoksoflife.com from here. From search results, it is browsed by category, collection and course, with a
visual recipe index. The order below follows that idea and needs your eye against the real page.

| Order | Section | Shows |
|---|---|---|
| 1 | Ask | The voice signal, "What shall we cook today?", link to the tea sample video |
| 2 | Continue (only if a dish is unfinished) | Name, "Step 3 of 5", Resume |
| 3 | Featured dish | Paneer butter masala picture, 29 minutes on the stove, 5 steps, Cook this |
| 4 | Browse | Breakfast 9, Rice 6, Curries and dal 10, Tea and sweets 6, Under 15 minutes 13, South Indian 12, North Indian 11, All dishes 30 |
| 5 | Good first dishes | 4 or 8 pictures with name and stove time |
| 6 | Plans for the week | 3 plans, below |
| 7 | Your recipes (only if there are any) | Name, "Added by you" |
| 8 | All dishes | Names only |

- **Times** say "on the stove", because the recipes count cooking minutes only, not chopping or soaking.
- **No ratings, calories or servings.** The app has no such data, and invented numbers are easy to spot.
- **A dish without a photo** is a line of text, never an empty frame or an icon.

**A plan is seven dinners, one per day,** with a shopping list grouped by dish. Your choice is kept in the browser, and Home
then shows today's dish.

- Quick week: lemon rice, dal tadka, besan chilla, aloo jeera, paneer bhurji, tomato rasam, curd rice
- South Indian week: onion sambar, tomato rice, cabbage poriyal, tomato rasam, rava upma, plain dosa, sweet pongal
- North Indian week: chana masala, aloo gobi, jeera rice, khichdi, bhindi fry, dal tadka, paneer butter masala

## 4. Left panel

| Item | Opens |
|---|---|
| Culnisense (name on top) | Home |
| New chat | Home, listening. While a dish is on, it asks first: "Stop cooking it?" |
| Search | One field, results in two groups: dishes, and your past chats |
| Profile | Name, language heard last, dishes cooked, colours, letters, How it works, Under the hood, Delete my history |
| Saved | Saved dishes, saved plan |
| BYOM, "Your model and recipes" | Recipes: paste, speak, file, dub (today's Add my recipe). Model: see section 9 |
| Your dishes | One row per dish, newest first, with "Step 2 of 5" or "Cooked yesterday" |
| Sarvam credits | Always at the bottom |

- **A dish row holds the entire conversation.** Opening an old one is read only, with "Cook again", or "Continue from step 3"
  if it was left unfinished in the last 12 hours.
- **History lives in the browser on that device.** There is no login, and the free server loses its files whenever it restarts.
  Kept: words, times, steps. Never kept: camera pictures, sound, keys.
- Today's Menu button goes away. Everything in it has a place above.

## 5. Right panel

**Share** on top, then three tabs. The same three fit in Indian scripts; four would not.

| Tab | While cooking | Where it comes from |
|---|---|---|
| Docs | Ingredients, all steps with done and now marked, your original recipe file, shopping list | Data the app has |
| Images | Dish photo and step photos, with credit | Your photos, or openly licensed ones stored in the app |
| Videos | One or two chosen videos, "Add a YouTube link" | A list we write by hand, and links the user pastes |

- **Share** gives a link to a dish (`/?dish=dal-tadka`) or the conversation as text. A conversation cannot be a link, because
  it never leaves the browser.
- **YouTube sound is a real hazard.** The microphone would hear a video say "next" and skip a step. While a pan is on, videos
  play muted with captions. At other times, playing a video with sound switches listening off, and the voice panel says so.
- On Home this panel is a narrow strip, so recipes get the room.

## 6. Cooking: the three centre panels

![Cooking, wide laptop](ui-plan/cook.png)

![Cooking, small laptop: side panels folded](ui-plan/cook-laptop.png)

**Panel 1, dish box.** Picture on the left, step on the right. The picture area is a fixed frame with its own floor and shadow.
Later, a 3D model goes into the same frame with no layout change.

**Panel 2, voice.** The signal bars the app has today, larger, with the state in words and Stop, Repeat, Next. The five states
stay as they are: listening (calm bars), hearing you (bars follow your voice), thinking (three dots), speaking (the tile
fills ivory), stopped (pause sign).

**Panel 3, last two messages.** The last two things actually said, newest larger. "Whole conversation" opens the rest upward
over the dish box and leaves Stop in reach. Button taps and ignored background talk are not shown.

| State | Dish box | Voice panel | Chat panel |
|---|---|---|---|
| Dish picked | Picture, name, ingredients | "Say start cooking", Start | Last two |
| Camera check | Large camera, "Point at the vessel" | Listening, Start | Last two |
| Step running | Picture, camera window, step, Look for | Stop, Repeat, Next | Last two |
| Side question | Unchanged, step still visible | Thinking, then Speaking | Question, answer |
| Step ready | Next step, "Step 1 looks done" for 6 seconds | Speaking | Last two |
| Cannot tell | Large camera, "I can't see clearly. Is it done?", step and Look for stay | Stop, Not yet, It's done | Last two |
| Pan warning | Everything ivory, dark triangle, 46 px warning, large camera | Alarm, then Speaking | Includes the warning |
| Stopped | "Stopped. I am not watching the pan." | Resume, Repeat, Next | Last two |
| Finished | Picture, "Finished. Turn off the stove." | Cook something else | Last two |
| Connection or credits lost | "Watch the pan yourself", with the reason | Buttons still work | Last two |

![Pan warning](ui-plan/warning.png)

Steps with nothing to see (9 of them, such as grinding) say "I can't judge this one. Say next when it's done."

### Sizes

| Screen | Left | Right while cooking | Step text |
|---|---|---|---|
| 1360 px and wider | 256 px, open | 312 px, open | 35 px |
| 900 to 1359 | Strip of 76 px while cooking | Strip of 76 px | 40 px |
| 600 to 899 | Strip | Slides over | 32 px or more |
| Phone | Slides in from the left | Slides up, at most half the height | 25 to 29 px |

I measured the drawings at 1440x900, 1280x720, 1280x600, 390x780 and 360x640 with the longest step in the app, in English.
Tamil was measured at 1440x900, 1280x720 and 360x640. Everything fits without scrolling.

![Phone: 390 wide, 360 wide, and 360 wide in Tamil](ui-plan/phone.png)

## 7. How it should look

### Colours

| Name | Hex | Use | Ivory text on it |
|---|---|---|---|
| Well | `#070D12` | Sunk areas, all shadows | 17.9 to 1 |
| Black ice | `#101B23` | Page | 16.0 to 1 |
| Slab | `#1C2C36` | Buttons | 13.2 to 1 |
| Frost | `#6F8792` | Edges and lines, not text | |
| Mist | `#C3CFD4` | Secondary text | |
| Ivory | `#FBF5E4` | Text, the main button | Black ice on it: 16.0 to 1 |

The orange `#FF6D04` is deleted from the app. The current step, the "look for" mark and the warning sign become ivory or black
ice. With no colour to lean on, every state differs by shape, fill or size.

### What makes it look made by a person

What looks machine-made today, and the change:

| Today | Change |
|---|---|
| Every item is the same rounded card | Photos with a name under them, or plain lines of text |
| One corner radius everywhere | Dish box 6, photos 4, buttons 14, fields 10 |
| Four depth effects on each surface | One shadow pair and one lit edge |
| Everything raised | **Raised means you can press it. Sunk means something goes in. The rest is flat** |
| Drawn curry | Your photo |
| Everything the same size | One big thing per screen |

Rules to check the finished pages against:

1. No orange outside the paneer picture, the camera and a playing video.
2. No colour outside the table.
3. At most 4 raised things while cooking.
4. No emoji, sparkles, robots, chat bubbles, or icons in tinted squares.
5. No capital-letter labels, and no arrows after button words.
6. No entrance animation on lists. Only the voice signal, a warning, or something you pressed may move.
7. No text under 16 px. The step, Look for and the voice state are readable from a metre on a laptop.
8. A black and white screenshot must still show every state clearly.

### Photos

Other dishes pass through one filter that turns them into black ice and ivory. The paneer picture never does.

## 8. Sarvam credits

They sit at the bottom left, as in the first cooking picture in section 6.

- **No balance call is documented.** Sarvam shows "Credits Left" in its dashboard, under Settings, Billing. The installed
  Sarvam package has no such call for a normal account either.
- **What the app will do:** you copy the balance from the dashboard once. The server then counts each call (characters
  spoken, seconds heard, words sent to the model) and subtracts the published price.
- **The wording is "At most ₹812 left (dashboard, 28 Dec)".** If the server restarts, or a price is not published, the true
  balance can only be lower. A call without a known price is counted and shown as unpriced, never as free.
- **Prices found so far,** all to be confirmed by you on the dashboard: Bulbul v4 Flash ₹2 per 1,000 characters, Translate ₹2
  per 1,000 characters, speech to text ₹0.49 per minute. For Sarvam 105B the sources disagree. I found none for the vision model.
- **When credits run out,** Sarvam answers with error 402. The app then says "Not watching the pan" aloud from a clip loaded
  earlier, and the buttons keep working.
- **Who sees the balance:** everyone sees what this dish has used. I suggest the full balance shows only after you enter an
  owner code, because a public balance invites people to drain it.

## 9. BYOM

| Part | When |
|---|---|
| Your own recipes: paste, speak, file, dub | Now. They are also kept in the browser, so a server restart cannot lose them |
| Your own Sarvam key | Now, if time allows. Kept only until the page is closed, never stored or logged |
| Choose between the vision models already supported | Now, if time allows |
| Any model address typed by a visitor | After the demo. Letting visitors make our server call any address is a known security hole |

What does not work yet will say so on the page. No fake buttons.

## 10. Order of work

Each stage ends with a working app, saved and tagged, so there is always something to demo.

| Stage | Day | Contents |
|---|---|---|
| 1 | 27 Dec | The three-column page and phone version. Cooking screen with all its states. Dish history. Leaving a dish always asks first |
| 2 | 28 Dec | Home, plans, search, saved, profile. Right panel, share, videos. Photos |
| 3 | 28 to 29 Dec | Credits, the 402 case, own recipes kept in the browser. Own key only if time allows |
| 4 | 29 Dec | Landing page with "Try now". Translations of all new words. No new features after this |
| 5 | 30 Dec | Two full rehearsals on the real site. Fixes only |

**Cut first if time runs short, in this order:** own key and model choice, plans, videos inside the page (links stay),
profile, olive palette on the new screens. **Never cut:** Stop, warnings, the visible step, the ask-before-leaving check, credits.

**Files:** new `static/records.js` (history and saved items), `static/workspace.js` (panels and home), `static/workspace.css`,
`static/media.json` (photos, credits, videos per dish), `app/meter.py` and `app/prices.json`. Small changes to `index.html`,
`app.js`, `main.py` and `sarvam_api.py`. The voice, language and best-frame logic stays as it is.

## 11. Risks found in the current code

| Risk | Fix |
|---|---|
| Going Home ends the dish at once; only Back asks first | Every way out uses the same check |
| "Connection lost" is spoken through the server, so it is silent when the connection is lost | Load that clip before step 1 |
| The free server forgets its files when it restarts, so an own recipe can vanish mid-dish | Keep it in the browser and send it back |
| New words are translated only when someone first speaks that language, so the first person waits | Translate everything once on 29 December and ship the file |
| The dish list sends only names, not times or regions | Add them to the existing call |
| A pop-up window blocks the Stop button behind it | No pop-ups while a pan is on |

## 12. How we know it works

1. Someone new reads the step and Look for from a metre away.
2. After three side questions, the step is still on the screen, and "repeat" says it.
3. With any panel open, Stop works in one touch.
4. A warning closes open panels, pauses a video and sounds the alarm within a second.
5. A video that says "next" never moves the step.
6. With the network off, the app says so aloud, and Next still works.
7. After closing and opening the page mid-dish, "Continue" is offered.
8. A whole dish works by voice alone, and by keyboard alone.
9. Hindi, Tamil and Kannada fit at 360 px wide and 1280 px wide.
10. The unit tests pass, with new ones for credits, own recipes and keys.

Items 1, 4 and 5 need a real phone and laptop in a kitchen. That part is yours.

## 13. What I need from you

1. **The paneer butter masala picture:** large, seen from slightly above. A see-through background is best.
2. **Photos of 7 other dishes,** or a yes to free, openly licensed ones with a credit line. I could not check how many of our
   dishes have good free photos, because Wikimedia limited my requests.
3. **Prices and "Credits Left"** from your Sarvam dashboard.
4. **YouTube links** you like, for 5 to 8 dishes. I cannot open YouTube from here to check them.

## 14. Skills and sources

**Claude skills read for this plan:** frontend-design (Anthropic), refactoring-ui (edisonmbli), mobile-taste (draftbit),
design-audit (wonjyou). Also found but not used: mobile-app-ui-design (ceorkm), superdesign (superdesigndev).

**Sources, read as search summaries and not as full pages:**
[Sarvam billing](https://docs.sarvam.ai/api/platform/billing),
[Sarvam pricing](https://docs.sarvam.ai/api/getting-started/pricing),
[Sarvam API pricing](https://www.sarvam.ai/api-pricing),
[The Woks of Life recipe index](https://thewoksoflife.com/visual-recipe-index/),
[The Woks of Life recipe filter](https://thewoksoflife.com/filter/),
[YouTube player rules](https://developers.google.com/youtube/player_parameters),
[Render free plan](https://render.com/docs/free).

## As built (26 December 2026)

What differs from the plan above, and why.

- **Under 760 px** both side panels are drawers that end above the voice bar, so Stop is always in reach. From 760 px they fold to a strip of icons. Below 1000 px only one of them can be open.
- **The dish and the real pan** share the picture box: one above the other on a large screen, side by side on a phone, a small inset in between. A dish without a picture shows the camera alone.
- **Nobody watching is a headline.** Stopped, camera lost and connection lost replace the step as the largest text; the step becomes the small print.
- **A warning** closes whatever covers it, stays until a later check, Stop or the next step clears it, and beeps by itself if speech fails.
- **Videos** are always muted, because their sound would be taken for the cook's voice.
- **Under the hood** opens from Profile and stands beside the page from 1100 px.
- **BYOM** takes your own recipes. The Model tab lists the models in use; bringing your own model or key is not built.
- **Credits** are counted by the app, because Sarvam has no documented call for the balance.

Not checked yet: live Sarvam calls with the new screens, the translations of the new texts, real phones, Safari and Firefox, and YouTube playback.
