import os

# Ensure the Django settings module is set before importing any Django apps or
# models. Importing routing/consumers (which import models) before the
# settings are configured triggers ImproperlyConfigured errors when Daphne
# (or any ASGI server) imports this module.
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'rfq_auction.settings')

from django.core.asgi import get_asgi_application
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.auth import AuthMiddlewareStack

# Create the Django ASGI application first. This ensures Django's app
# registry is populated (apps are loaded) before importing any modules
# that may import Django models (like `rfq.routing` / consumers).
django_asgi_app = get_asgi_application()

# Import routing after the ASGI app is created to avoid AppRegistryNotReady
import rfq.routing

application = ProtocolTypeRouter({
    'http': django_asgi_app,
    'websocket': AuthMiddlewareStack(
        URLRouter(rfq.routing.websocket_urlpatterns)
    ),
})
