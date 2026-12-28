"""MCP connector for Sarvam Cowork (Streamable HTTP, JSON responses). No sign-in.

Every tool is plain code over the built-in recipes: no model runs, so it costs no credits, stores nothing and cannot
see recipes people added themselves."""
import json
from . import store

READ_ONLY = {"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True, "openWorldHint": False}
TOOLS = [
    {"name": "search_recipes", "title": "Search recipes",
     "description": "Finds Culnisense's built-in Indian recipes by dish name or ingredient. Returns up to 10 ids and names.",
     "inputSchema": {"type": "object", "properties": {"query": {"type": "string", "description": "A dish or ingredient, such as tomato"}},
                     "required": ["query"]}, "annotations": READ_ONLY},
    {"name": "get_recipe", "title": "Get a recipe",
     "description": "Gives one built-in recipe: ingredients and steps, each step with what it looks like when it is done.",
     "inputSchema": {"type": "object", "properties": {"id": {"type": "string", "description": "An id from search_recipes"}},
                     "required": ["id"]}, "annotations": READ_ONLY},
    {"name": "shopping_list", "title": "Shopping list",
     "description": "Combines the ingredients of up to 10 built-in recipes into one list, without repeats.",
     "inputSchema": {"type": "object", "properties": {"ids": {"type": "array", "items": {"type": "string"}, "maxItems": 10}},
                     "required": ["ids"]}, "annotations": READ_ONLY},
]
INSTRUCTIONS = ("Culnisense is a hands-free cooking companion. These tools read its built-in Indian recipes. "
                "Use search_recipes first, then get_recipe or shopping_list with the ids it returns.")


def call(name: str, args: dict):
    if name == "search_recipes":
        return store.search(str(args.get("query", ""))[:200], 10)
    if name == "get_recipe":
        found = store.get_builtin(str(args.get("id", "")))
        if not found:
            return None
        return {k: found[k] for k in ("id", "name", "region", "diet", "ingredients", "steps") if k in found}
    if name == "shopping_list":
        seen = {}
        for rid in [str(i) for i in args["ids"][:10]] if isinstance(args.get("ids"), list) else []:
            for item in (store.get_builtin(rid) or {}).get("ingredients", []):
                seen.setdefault(item.lower(), item)
        return list(seen.values())
    raise KeyError(name)


def handle(msg):
    """One JSON-RPC message, or a batch. Returns the reply, or None when nothing needs an answer."""
    if isinstance(msg, list):
        replies = [r for r in map(handle, [m for m in msg[:20] if not isinstance(m, list)]) if r is not None]
        return replies or None
    if not isinstance(msg, dict) or "id" not in msg:
        return None                                    # a notification
    method, params = msg.get("method"), msg.get("params") if isinstance(msg.get("params"), dict) else {}
    if method == "initialize":
        result = {"protocolVersion": params.get("protocolVersion", "2025-06-18"), "capabilities": {"tools": {}},
                  "serverInfo": {"name": "culnisense", "title": "Culnisense recipes", "version": "1.1"}, "instructions": INSTRUCTIONS}
    elif method == "tools/list":
        result = {"tools": TOOLS}
    elif method == "tools/call":
        try:
            out = call(params.get("name"), params["arguments"] if isinstance(params.get("arguments"), dict) else {})
        except KeyError:
            return {"jsonrpc": "2.0", "id": msg["id"], "error": {"code": -32602, "message": f"Unknown tool: {params.get('name')}"}}
        if out is None:
            result = {"content": [{"type": "text", "text": "No built-in recipe has that id. Use search_recipes first."}], "isError": True}
        else:
            result = {"content": [{"type": "text", "text": json.dumps(out, ensure_ascii=False)}]}
    elif method == "ping":
        result = {}
    else:
        return {"jsonrpc": "2.0", "id": msg["id"], "error": {"code": -32601, "message": "Method not found"}}
    return {"jsonrpc": "2.0", "id": msg["id"], "result": result}
