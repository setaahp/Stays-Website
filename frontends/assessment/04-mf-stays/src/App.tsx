import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CurrencyProvider } from './context/CurrencyContext';
import { LocaleProvider } from './i18n/LocaleContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { RequireHost } from './components/RequireHost';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { SearchFiltersProvider } from './context/SearchFiltersContext';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { DetailErrorBoundary } from './components/detail/DetailErrorBoundary';
import { ListingPhotoTourPage } from './pages/ListingPhotoTourPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { TripsPage } from './pages/TripsPage';
import { WishlistPage } from './pages/WishlistPage';
import { WishlistCollectionPage } from './pages/WishlistCollectionPage';
import { SharedWishlistPage } from './pages/SharedWishlistPage';
import { ProfilePage } from './pages/ProfilePage';
import { HostNewListingPage, HostReservationsPage } from './pages/HostPages';
import { HostDashboardPage } from './pages/HostDashboardPage';
import { GuestBookingDetailPage, HostBookingDetailPage } from './pages/BookingDetailPage';
import { ToastProvider } from './components/Toast';
import { HostCalendarPage } from './pages/HostCalendarPage';
import { HostProfilePage } from './pages/HostProfilePage';
import { HostEarningsPage } from './pages/HostEarningsPage';
import { LanguagesPage } from './pages/LanguagesPage';
import { MessagesPage } from './pages/MessagesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { AccountSettingsPage } from './pages/AccountPages';
import { HelpPage, GiftCardsPage, CohostPage, ReferHostPage } from './pages/AirbnbExtrasPages';
import { FeaturePlaceholderPage } from './pages/FeaturePlaceholderPage';

function AppShell() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  return (
    <SearchFiltersProvider>
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/listing/:id" element={<DetailErrorBoundary><ListingDetailPage /></DetailErrorBoundary>} />
        <Route path="/listing/:id/photos" element={<ListingPhotoTourPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/trips" element={<TripsPage />} />
        <Route path="/trips/:id" element={<GuestBookingDetailPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/profile/edit" element={<Navigate to="/profile" replace />} />
        <Route path="/wishlist" element={<WishlistPage />} />
        <Route path="/wishlist/shared/:token" element={<SharedWishlistPage />} />
        <Route path="/wishlist/:collectionId" element={<WishlistCollectionPage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/account/languages" element={<LanguagesPage />} />
        <Route path="/account/settings" element={<AccountSettingsPage />} />
        <Route path="/help" element={<HelpPage />} />
        <Route path="/gift-cards" element={<GiftCardsPage />} />
        <Route path="/host/refer" element={<ReferHostPage />} />
        <Route path="/host/cohost" element={<CohostPage />} />
        <Route path="/host/new-listing" element={<HostNewListingPage />} />
        <Route
          path="/host/listings"
          element={
            <RequireHost>
              <HostDashboardPage />
            </RequireHost>
          }
        />
        <Route
          path="/host/bookings/:id"
          element={
            <RequireHost>
              <HostBookingDetailPage />
            </RequireHost>
          }
        />
        <Route
          path="/host/listings/:id/calendar"
          element={
            <RequireHost>
              <HostCalendarPage />
            </RequireHost>
          }
        />
        <Route path="/host/sessions" element={<Navigate to="/host/reservations" replace />} />
        <Route
          path="/host/reservations"
          element={
            <RequireHost>
              <HostReservationsPage />
            </RequireHost>
          }
        />
        <Route path="/host/earnings" element={<HostEarningsPage />} />
        <Route path="/host/:id" element={<HostProfilePage />} />
        <Route path="*" element={<FeaturePlaceholderPage />} />
      </Routes>
      {!isHome && <Footer />}
    </SearchFiltersProvider>
  );
}

export default function App() {
  return (
    <LocaleProvider>
      <CurrencyProvider>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter basename="/stays">
              <AppShell />
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </CurrencyProvider>
    </LocaleProvider>
  );
}
