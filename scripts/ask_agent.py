"""Chat with the Voice Agent from the terminal:  python -m scripts.ask_agent "How do I make tomato rice?" """
import asyncio, sys
from app import voice_agent

print(asyncio.run(voice_agent.ask(" ".join(sys.argv[1:]) or "How do I make tomato rice?")))
