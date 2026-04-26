from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.authtoken.models import Token
from django.contrib.auth import authenticate
from django.contrib.auth.models import User

from core.permissions import IsBuyer, IsSupplier
from core.response import api_response
from .models import Auction, UserProfile
from .serializers import (
    AuctionSerializer, AuctionDetailSerializer,
    BidSerializer, BidCreateSerializer,
)
from . import services


# ── Auth ──────────────────────────────────────────────────────────────────────

class RegisterView(APIView):
    """Only superuser or authenticated buyer can create accounts."""

    def post(self, request):
        if not (request.user.is_superuser or
                (hasattr(request.user, 'profile') and request.user.profile.role == 'BUYER')):
            return Response(api_response(False, 'Permission denied.'), status=403)

        username = request.data.get('username')
        password = request.data.get('password')
        role     = request.data.get('role', 'SUPPLIER').upper()

        if not username or not password:
            return Response(api_response(False, 'username and password required.'), status=400)
        if role not in ('BUYER', 'SUPPLIER'):
            return Response(api_response(False, 'Invalid role.'), status=400)
        if User.objects.filter(username=username).exists():
            return Response(api_response(False, 'Username already taken.'), status=400)

        user = User.objects.create_user(username=username, password=password)
        UserProfile.objects.create(user=user, role=role)
        token, _ = Token.objects.get_or_create(user=user)
        return Response(api_response(True, 'Account created.', {'username': username, 'role': role, 'token': token.key}), status=201)


class LoginView(APIView):
    permission_classes = []

    def post(self, request):
        user = authenticate(username=request.data.get('username'), password=request.data.get('password'))
        if not user:
            return Response(api_response(False, 'Invalid credentials.'), status=401)
        token, _ = Token.objects.get_or_create(user=user)
        role = user.profile.role if hasattr(user, 'profile') else None
        return Response(api_response(True, 'Login successful.', {'token': token.key, 'role': role, 'username': user.username}))


# ── Auctions ──────────────────────────────────────────────────────────────────

class AuctionListCreateView(APIView):


    def get(self, request):
        # All authenticated users may list all auctions (buyers and suppliers)
        qs = Auction.objects.all()
        return Response(api_response(True, data=AuctionSerializer(qs, many=True).data))

    def post(self, request):
        if not hasattr(request.user, 'profile') or request.user.profile.role != 'BUYER':
            return Response(api_response(False, 'Buyers only.'), status=403)
        serializer = AuctionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        auction = serializer.save(created_by=request.user)
        return Response(api_response(True, 'Auction created.', AuctionSerializer(auction).data), status=201)


class AuctionDetailView(APIView):

    def _get_auction(self, pk):
        try:
            return Auction.objects.get(pk=pk)
        except Auction.DoesNotExist:
            return None

    def get(self, request, pk):
        auction = self._get_auction(pk)
        if not auction:
            return Response(api_response(False, 'Not found.'), status=404)
        return Response(api_response(True, data=AuctionDetailSerializer(auction).data))


class ActivateAuctionView(APIView):
    permission_classes = [IsBuyer]

    def post(self, request, pk):
        try:
            auction = Auction.objects.get(pk=pk)
        except Auction.DoesNotExist:
            return Response(api_response(False, 'Not found.'), status=404)
        auction = services.activate_auction(auction, request.user)
        return Response(api_response(True, 'Auction activated.', AuctionSerializer(auction).data))




# ── Bids ──────────────────────────────────────────────────────────────────────

class BidCreateView(APIView):
    permission_classes = [IsSupplier]

    def post(self, request, pk):
        try:
            auction = Auction.objects.get(pk=pk)
        except Auction.DoesNotExist:
            return Response(api_response(False, 'Not found.'), status=404)
        serializer = BidCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        bid = services.place_bid(auction.id, request.user, serializer.validated_data)
        return Response(api_response(True, 'Bid placed.', BidSerializer(bid).data), status=201)
