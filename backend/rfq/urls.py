from django.urls import path
from . import views

urlpatterns = [
    path('auth/register/', views.RegisterView.as_view()),
    path('auth/login/',    views.LoginView.as_view()),
    path('auctions/',                     views.AuctionListCreateView.as_view()),
    path('auctions/<int:pk>/',            views.AuctionDetailView.as_view()),
    path('auctions/<int:pk>/activate/',   views.ActivateAuctionView.as_view()),
    path('auctions/<int:pk>/bids/',       views.BidCreateView.as_view()),
]
