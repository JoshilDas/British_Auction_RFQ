from django.db import models
from django.contrib.auth.models import User
from django.utils import timezone
from decimal import Decimal


class UserProfile(models.Model):
    class Role(models.TextChoices):
        BUYER    = 'BUYER',    'Buyer'
        SUPPLIER = 'SUPPLIER', 'Supplier'

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    role = models.CharField(max_length=10, choices=Role.choices)

    def __str__(self):
        return f'{self.user.username} ({self.role})'


class Auction(models.Model):
    class Status(models.TextChoices):
        PENDING     = 'PENDING',     'Pending'
        ACTIVE      = 'ACTIVE',      'Active'
        CLOSED      = 'CLOSED',      'Closed'
        FORCE_CLOSED = 'FORCE_CLOSED', 'Force Closed'

    class TriggerType(models.TextChoices):
        BID_RECEIVED    = 'BID_RECEIVED',    'Any Bid'
        ANY_RANK_CHANGE = 'ANY_RANK_CHANGE', 'Any Rank Change'
        L1_RANK_CHANGE  = 'L1_RANK_CHANGE',  'L1 Rank Change'

    rfq_name               = models.CharField(max_length=255)
    reference_id           = models.CharField(max_length=100, unique=True)
    created_by             = models.ForeignKey(User, on_delete=models.CASCADE, related_name='created_auctions')
    bid_start_time         = models.DateTimeField()
    bid_close_time         = models.DateTimeField()
    forced_close_time      = models.DateTimeField()  # NEVER mutated after creation
    pickup_service_date    = models.DateField()
    trigger_window_minutes = models.PositiveIntegerField(default=5)
    extension_duration_minutes = models.PositiveIntegerField(default=5)
    extension_trigger_type = models.CharField(max_length=20, choices=TriggerType.choices, default=TriggerType.BID_RECEIVED)
    current_lowest_bid     = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    current_l1_supplier    = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='l1_auctions')
    status                 = models.CharField(max_length=15, choices=Status.choices, default=Status.PENDING)
    created_at             = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.rfq_name} [{self.status}]'


class AuctionSupplier(models.Model):
    auction    = models.ForeignKey(Auction, on_delete=models.CASCADE, related_name='auction_suppliers')
    supplier   = models.ForeignKey(User, on_delete=models.CASCADE, related_name='auction_invites')
    invited_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('auction', 'supplier')


class Bid(models.Model):
    auction             = models.ForeignKey(Auction, on_delete=models.CASCADE, related_name='bids')
    supplier            = models.ForeignKey(User, on_delete=models.CASCADE, related_name='bids')
    carrier_name        = models.CharField(max_length=255)
    freight_charges     = models.DecimalField(max_digits=12, decimal_places=2)
    origin_charges      = models.DecimalField(max_digits=12, decimal_places=2)
    destination_charges = models.DecimalField(max_digits=12, decimal_places=2)
    total_amount        = models.DecimalField(max_digits=12, decimal_places=2, editable=False)
    transit_time        = models.CharField(max_length=100)
    quote_validity      = models.DateField()
    rank                = models.PositiveIntegerField(null=True, blank=True)
    created_at          = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        self.total_amount = self.freight_charges + self.origin_charges + self.destination_charges
        super().save(*args, **kwargs)

    class Meta:
        ordering = ['total_amount']


class AuctionActivityLog(models.Model):
    auction      = models.ForeignKey(Auction, on_delete=models.CASCADE, related_name='activity_logs')
    event_type   = models.CharField(max_length=50)
    description  = models.TextField()
    triggered_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at   = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
