# Culnisense in Sarvam Cowork

A Cowork agent can use Culnisense's built-in recipes as a tool. The connector is an MCP server at
`https://culnisense.onrender.com/mcp`, with **no sign-in**. Code: [app/mcp.py](../app/mcp.py), route in [app/main.py](../app/main.py).

| Tool | What it does |
|---|---|
| `search_recipes` | Finds built-in Indian recipes by dish or ingredient |
| `get_recipe` | One recipe: ingredients and steps, each with what "done" looks like |
| `shopping_list` | One list of ingredients for several recipes, without repeats |

All three are plain code over the built-in recipes. No model runs, so they cost no credits and store nothing.
They cannot see recipes people added themselves: the tests check this (`tests/test_app.py`).

## Set it up

1. Open Cowork, then **Connectors**, then **Add Custom MCP**.
2. Name it **Culnisense**, paste `https://culnisense.onrender.com/mcp` and choose **No sign-in**.
3. Add it. Sarvam reviews new connectors before their tools work. After the review, Cowork should find three tools.
4. To make an agent for it, use [SKILL.md](SKILL.md) as its skill.

Try: "Find two tomato dishes and make me one shopping list with Culnisense."

The free server sleeps when idle, so the first call can take up to a minute.
