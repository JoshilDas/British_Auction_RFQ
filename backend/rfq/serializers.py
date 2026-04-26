from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Auction, Bid, AuctionActivityLog, AuctionSupplier, UserProfile
from django.utils import timezone as dj_timezone
from datetime import datetime


class UserProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username')

    class Meta:
        model = UserProfile
        fields = ['username', 'role']


class AuctionSerializer(serializers.ModelSerializer):
    created_by = serializers.StringRelatedField()
    current_l1_supplier = serializers.StringRelatedField()

    class Meta:
        model = Auction
        fields = [
            'id', 'rfq_name', 'reference_id', 'created_by',
            'bid_start_time', 'bid_close_time', 'forced_close_time',
            'pickup_service_date', 'trigger_window_minutes',
            'extension_duration_minutes', 'extension_trigger_type',
            'current_lowest_bid', 'current_l1_supplier', 'status', 'created_at',
        ]
        read_only_fields = ['id', 'created_by', 'current_lowest_bid', 'current_l1_supplier', 'status', 'created_at']

    def to_representation(self, instance):
        """Render datetime fields in local timezone (settings.TIME_ZONE) instead of UTC.
        The DB still stores UTC when USE_TZ=True — this only changes the serialized output.
        """
        data = super().to_representation(instance)

        def _local_iso(dt):
            if not dt:
                return dt
            try:
                return dj_timezone.localtime(dt).isoformat()
            except Exception:
                # fallback to default string representation
                return dt.isoformat() if hasattr(dt, 'isoformat') else dt

        for fld in ('bid_start_time', 'bid_close_time', 'forced_close_time', 'created_at'):
            val = getattr(instance, fld, None)
            if val is not None:
                data[fld] = _local_iso(val)

        return data

    def validate(self, data):
        """Ensure incoming naive datetimes are interpreted in the project's local timezone.

        Clients should ideally send timezone-aware ISO datetimes (e.g. 2026-04-26T22:00:00+05:30).
        When clients send naive datetimes (no tz info), assume settings.TIME_ZONE (Asia/Kolkata)
        and make them timezone-aware before the model saves them; Django will store UTC.
        """
        for fld in ('bid_start_time', 'bid_close_time', 'forced_close_time'):
            val = data.get(fld)
            if isinstance(val, datetime) and dj_timezone.is_naive(val):
                data[fld] = dj_timezone.make_aware(val, dj_timezone.get_default_timezone())

        # Chronological sanity checks
        start = data.get('bid_start_time')
        close = data.get('bid_close_time')
        forced = data.get('forced_close_time')

        errors = {}
        if start and close and start >= close:
            errors['bid_close_time'] = 'bid_close_time must be after bid_start_time.'
        if close and forced and close > forced:
            errors['forced_close_time'] = 'forced_close_time must be equal to or after bid_close_time.'

        if errors:
            raise serializers.ValidationError(errors)

        return data


class BidSerializer(serializers.ModelSerializer):
    supplier = serializers.StringRelatedField()

    class Meta:
        model = Bid
        fields = [
            'id', 'supplier', 'carrier_name',
            'freight_charges', 'origin_charges', 'destination_charges',
            'total_amount', 'transit_time', 'quote_validity', 'rank', 'created_at',
        ]
        read_only_fields = ['id', 'supplier', 'total_amount', 'rank', 'created_at']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        created = getattr(instance, 'created_at', None)
        if created is not None:
            try:
                data['created_at'] = dj_timezone.localtime(created).isoformat()
            except Exception:
                data['created_at'] = created.isoformat() if hasattr(created, 'isoformat') else created
        return data


class BidCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Bid
        fields = ['carrier_name', 'freight_charges', 'origin_charges', 'destination_charges', 'transit_time', 'quote_validity']


class ActivityLogSerializer(serializers.ModelSerializer):
    triggered_by = serializers.StringRelatedField()

    class Meta:
        model = AuctionActivityLog
        fields = ['id', 'event_type', 'description', 'triggered_by', 'created_at']


class AuctionDetailSerializer(AuctionSerializer):
    bids         = BidSerializer(many=True, read_only=True)
    activity_logs = ActivityLogSerializer(many=True, read_only=True)

    class Meta(AuctionSerializer.Meta):
        fields = AuctionSerializer.Meta.fields + ['bids', 'activity_logs']
