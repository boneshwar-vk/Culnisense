"""A small MCP server (JSON-RPC over HTTP) so a Sarvam Cowork agent can search recipes and shop."""
import json
from . import brain, store

TOOLS = [
    {"name": "search_recipes", "description": "Search Culnisense Indian recipes by dish or ingredient",
     "inputSchema": {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]}},
    {"name": "get_recipe", "description": "Get one recipe with its steps",
     "inputSchema": {"type": "object", "properties": {"id": {"type": "string"}}, "required": ["id"]}},
    {"name": "shopping_list", "description": "Combined ingredient list for several recipe ids",
     "inputSchema": {"type": "object", "properties": {"ids": {"type": "array", "items": {"type": "string"}}},
                     "required": ["ids"]}},
]


def call(name: str, args: dict):
    if name == "search_recipes":
        return store.search(str(args.get("query", "")), 10)
    if name == "get_recipe":
        found = store.get(str(args.get("id", "")))
        return brain.ready(found) if found else {"error": "not found"}
    if name == "shopping_list":
        return brain.shopping_list([str(i) for i in args.get("ids", [])][:10])
    return {"error": "unknown tool"}


def handle(msg: dict):
    if "id" not in msg:
        return None  # notification
    method, params = msg.get("method"), msg.get("params") or {}
    if method == "initialize":
        result = {"protocolVersion": params.get("protocolVersion", "2025-06-18"), "capabilities": {"tools": {}},
                  "serverInfo": {"name": "culnisense", "version": "1.0"}}
    elif method == "tools/list":
        result = {"tools": TOOLS}
    elif method == "tools/call":
        out = call(params.get("name"), params.get("arguments") or {})
        result = {"content": [{"type": "text", "text": json.dumps(out, ensure_ascii=False)}]}
    elif method == "ping":
        result = {}
    else:
        return {"jsonrpc": "2.0", "id": msg["id"], "error": {"code": -32601, "message": "Method not found"}}
    return {"jsonrpc": "2.0", "id": msg["id"], "result": result}
