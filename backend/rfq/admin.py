from django.contrib import admin
from .models import (
    UserProfile, Auction, AuctionSupplier, Bid, AuctionActivityLog
)


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'role')
    search_fields = ('user__username', 'role')


@admin.register(Auction)
class AuctionAdmin(admin.ModelAdmin):
    list_display = ('rfq_name', 'reference_id', 'created_by', 'status', 'bid_start_time', 'bid_close_time')
    list_filter = ('status', 'extension_trigger_type')
    search_fields = ('rfq_name', 'reference_id', 'created_by__username')
    raw_id_fields = ('created_by', 'current_l1_supplier')


@admin.register(AuctionSupplier)
class AuctionSupplierAdmin(admin.ModelAdmin):
    list_display = ('auction', 'supplier', 'invited_at')
    raw_id_fields = ('auction', 'supplier')


@admin.register(Bid)
class BidAdmin(admin.ModelAdmin):
    list_display = ('auction', 'supplier', 'total_amount', 'rank', 'created_at')
    list_filter = ('auction',)
    search_fields = ('supplier__username', 'carrier_name')
    raw_id_fields = ('auction', 'supplier')


@admin.register(AuctionActivityLog)
class AuctionActivityLogAdmin(admin.ModelAdmin):
    list_display = ('auction', 'event_type', 'triggered_by', 'created_at')
    list_filter = ('event_type',)
    raw_id_fields = ('auction', 'triggered_by')
