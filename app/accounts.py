"""Sign in with Google: the browser gets a signed token from Google's own button, and this file checks it.

The app never sees a password. What is kept is the name, the email and Google's number for the account.
"""
from google.auth import exceptions
from google.auth.transport import requests as web
from google.oauth2 import id_token

from . import config, store


class NotSignedIn(Exception):
    pass


def google(credential: str) -> dict:
    """The person behind a token, if Google signed it for this app and the email is confirmed."""
    try:
        who = id_token.verify_oauth2_token(credential, web.Request(), config.GOOGLE_CLIENT_ID, clock_skew_in_seconds=10)
    except exceptions.TransportError:            # Google could not be asked: not the visitor's fault, and not a yes
        raise
    except (ValueError, exceptions.GoogleAuthError) as e:
        raise NotSignedIn(type(e).__name__) from e
    if not who.get("email_verified") or not who.get("email"):
        raise NotSignedIn("email not confirmed")
    person = {"name": str(who.get("name") or "")[:80], "email": str(who["email"])[:200]}
    store.save_account(str(who["sub"]), **person)
    return person
