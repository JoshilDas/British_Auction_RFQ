from rest_framework.exceptions import APIException
from rest_framework import status


class AuctionNotActive(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_code = 'auction_not_active'
    default_detail = 'Auction is not currently active.'


class AuctionForceClosed(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_code = 'auction_force_closed'
    default_detail = 'Auction has exceeded forced close time and has been force-closed.'


class AuctionBidTimePassed(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_code = 'auction_bid_time_passed'
    default_detail = 'Bidding window has closed.'


class AuctionNotStarted(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_code = 'auction_not_started'
    default_detail = 'Auction bidding has not started yet.'


class BuyerCannotBid(APIException):
    status_code = status.HTTP_403_FORBIDDEN
    default_code = 'buyer_cannot_bid'
    default_detail = 'Auction owner (buyer) cannot place a bid.'


class SupplierNotInvited(APIException):
    status_code = status.HTTP_403_FORBIDDEN
    default_code = 'supplier_not_invited'
    default_detail = 'You are not invited to this auction.'


class BidNotLowerThanCurrent(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_code = 'bid_not_lower'
    default_detail = 'Your bid must be strictly lower than the current lowest bid.'


class L1CannotBidHigher(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_code = 'l1_cannot_bid_higher'
    default_detail = 'You are already L1. You can only bid lower than your current price.'
