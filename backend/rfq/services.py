from django.db import transaction
from django.utils import timezone
from datetime import timedelta
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync

from .models import Auction, Bid, AuctionActivityLog, UserProfile
from django.contrib.auth.models import User
from rest_framework.exceptions import PermissionDenied, ValidationError
import logging

logger = logging.getLogger(__name__)
from core.exceptions import (
    AuctionNotActive, AuctionForceClosed, AuctionBidTimePassed,
    AuctionNotStarted, BuyerCannotBid,
    BidNotLowerThanCurrent, L1CannotBidHigher,
)


def _log(auction, event_type, description, triggered_by=None):
    AuctionActivityLog.objects.create(
        auction=auction,
        event_type=event_type,
        description=description,
        triggered_by=triggered_by,
    )


def _broadcast(auction_id, payload):

    channel_layer = get_channel_layer()
    try:
        async_to_sync(channel_layer.group_send)(
            f'auction_{auction_id}',
            {'type': 'auction_update', 'data': payload},
        )
    except Exception:
        logger.exception("Failed to broadcast auction update")


def _rerank_bids(auction):
    """Recompute ranks for all bids of this auction, ordered by total_amount asc."""
    bids = list(auction.bids.order_by('total_amount', 'created_at'))
    for i, bid in enumerate(bids, start=1):
        bid.rank = i
    Bid.objects.bulk_update(bids, ['rank'])
    return bids


def place_bid(auction_id, supplier, validated_data):
    """
    Core bid-placement logic. Runs inside select_for_update().
    Returns the saved Bid instance.
    """
    with transaction.atomic():
        auction = Auction.objects.select_for_update().get(pk=auction_id)
        now = timezone.now()

        if auction.status != Auction.Status.ACTIVE:
            if now > auction.forced_close_time:
                auction.status = Auction.Status.FORCE_CLOSED
                auction.save(update_fields=['status'])
                _log(auction, 'FORCE_CLOSED', 'Auction auto-closed at forced_close_time.')
            raise AuctionNotActive()

        if now > auction.forced_close_time:
            auction.status = Auction.Status.FORCE_CLOSED
            auction.save(update_fields=['status'])
            _log(auction, 'FORCE_CLOSED', 'Auction auto-closed at forced_close_time.')
            raise AuctionForceClosed()

        if now > auction.bid_close_time:
            raise AuctionBidTimePassed()

        if now < auction.bid_start_time:
            raise AuctionNotStarted()

        if auction.created_by_id == supplier.id:
            raise BuyerCannotBid()

        new_total = (
            validated_data['freight_charges']
            + validated_data['origin_charges']
            + validated_data['destination_charges']
        )

        if auction.current_lowest_bid is not None and new_total >= auction.current_lowest_bid:
            raise BidNotLowerThanCurrent()

        if auction.current_l1_supplier_id == supplier.id:
            own_best = auction.bids.filter(supplier=supplier).order_by('total_amount').first()
            if own_best and new_total >= own_best.total_amount:
                raise L1CannotBidHigher()

        bid = Bid(auction=auction, supplier=supplier, **validated_data)
        bid.save()

        prev_l1 = auction.current_l1_supplier_id

        _rerank_bids(auction)

        auction.current_lowest_bid = new_total
        auction.current_l1_supplier = supplier
        auction.save(update_fields=['current_lowest_bid', 'current_l1_supplier'])

        _log(auction, 'BID_SUBMITTED',
             f'Supplier {supplier.username} bid {new_total}.', triggered_by=supplier)

        window_start = auction.bid_close_time - timedelta(minutes=auction.trigger_window_minutes)
        in_window = now >= window_start

        if in_window:
            should_extend = False
            reason = ''

            trigger = auction.extension_trigger_type
            if trigger == Auction.TriggerType.BID_RECEIVED:
                should_extend = True
                reason = 'New bid received in trigger window.'
            elif trigger == Auction.TriggerType.ANY_RANK_CHANGE:
                should_extend = True
                reason = 'Rank changed in trigger window.'
            elif trigger == Auction.TriggerType.L1_RANK_CHANGE:
                if auction.current_l1_supplier_id != prev_l1:
                    should_extend = True
                    reason = 'L1 supplier changed in trigger window.'

            if should_extend:
                proposed = auction.bid_close_time + timedelta(minutes=auction.extension_duration_minutes)
                if proposed > auction.forced_close_time:
                    _log(auction, 'EXTENSION_SKIPPED',
                         'Extension skipped — would exceed forced_close_time.')
                else:
                    auction.bid_close_time = proposed
                    auction.save(update_fields=['bid_close_time'])
                    _log(auction, 'TIME_EXTENDED',
                         f'bid_close_time extended to {proposed.isoformat()}. Reason: {reason}')

        _broadcast(auction.id, {
            'event': 'BID_UPDATE',
            'bid_close_time': auction.bid_close_time.isoformat(),
            'forced_close_time': auction.forced_close_time.isoformat(),
            'current_lowest_bid': str(auction.current_lowest_bid),
            'status': auction.status,
        })

        return bid


def activate_auction(auction, buyer):
    if auction.created_by_id != buyer.id:
        raise PermissionDenied('Only the auction owner can activate it.')
    if auction.status != Auction.Status.PENDING:
        raise ValidationError('Only PENDING auctions can be activated.')
    auction.status = Auction.Status.ACTIVE
    auction.save(update_fields=['status'])
    _log(auction, 'ACTIVATED', f'Auction activated by {buyer.username}.', triggered_by=buyer)
    return auction

