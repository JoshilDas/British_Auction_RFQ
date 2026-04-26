import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.utils import timezone
from .models import Auction


class AuctionConsumer(AsyncWebsocketConsumer):

    async def connect(self):
        self.auction_id = self.scope['url_route']['kwargs']['auction_id']
        self.group_name = f'auction_{self.auction_id}'
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        # Send initial state on connect
        data = await self.get_initial_data()
        await self.send(text_data=json.dumps({'event': 'INIT', **data}))

    async def disconnect(self, code):
        await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def auction_update(self, event):
        await self.send(text_data=json.dumps(event['data']))

    # WS is READ ONLY — receive is intentionally a no-op
    async def receive(self, text_data=None, bytes_data=None):
        pass

    @database_sync_to_async
    def get_initial_data(self):
        try:
            a = Auction.objects.get(pk=self.auction_id)
            return {
                'bid_close_time':    a.bid_close_time.isoformat(),
                'forced_close_time': a.forced_close_time.isoformat(),
                'current_lowest_bid': str(a.current_lowest_bid) if a.current_lowest_bid else None,
                'status':            a.status,
                'server_time':       timezone.now().isoformat(),  # IST — client uses for drift correction
            }
        except Auction.DoesNotExist:
            return {'error': 'Auction not found'}
