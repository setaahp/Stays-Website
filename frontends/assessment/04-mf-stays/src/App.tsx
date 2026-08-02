import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CurrencyProvider } from './context/CurrencyContext';
import { LocaleProvider } from './i18n/LocaleContext';
import { EmailVerificationBanner } from './components/EmailVerificationBanner';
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
import { ProfileEditPage } from './pages/ProfileEditPage';
import { HostNewListingPage, HostReservationsPage } from './pages/HostPages';
import { HostDashboardPage } from './pages/HostDashboardPage';
import { GuestBookingDetailPage, HostBookingDetailPage } from './pages/BookingDetailPage';
import { ToastProvider } from './components/Toast';
import { HostCalendarPage } from './pages/HostCalendarPage';
import { HostProfilePage } from './pages/HostProfilePage';
import { HostEarningsPage } from './pages/HostEarningsPage';
import { MessagesPage } from './pages/MessagesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import {
  AccountSettingsLayout,
  AccountLanguagesSection,
  AccountNotificationsSection,
  AccountSettingsPlaceholder,
  LoginSecuritySection,
  PersonalInformationSection,
  PrivacySection,
} from './pages/AccountPages';
import { HelpPage, GiftCardsPage, CohostPage, ReferHostPage } from './pages/AirbnbExtrasPages';
import { FeaturePlaceholderPage } from './pages/FeaturePlaceholderPage';
import { BecomeHostPage } from './pages/BecomeHostPage';

function AppShell() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  return (
    <SearchFiltersProvider>
      <Header />
      <EmailVerificationBanner />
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
        <Route path="/profile/edit" element={<ProfileEditPage />} />
        <Route path="/wishlist" element={<WishlistPage />} />
        <Route path="/wishlist/shared/:token" element={<SharedWishlistPage />} />
        <Route path="/wishlist/:collectionId" element={<WishlistCollectionPage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/account/languages" element={<Navigate to="/account-settings/languages" replace />} />
        <Route path="/account/settings" element={<Navigate to="/account-settings/personal-info" replace />} />
        <Route path="/account/settings/login-security" element={<Navigate to="/account-settings/login-security" replace />} />
        <Route path="/account/settings/privacy" element={<Navigate to="/account-settings/privacy" replace />} />
        <Route path="/account/settings/notifications" element={<Navigate to="/account-settings/notifications" replace />} />
        <Route path="/account/settings/payments" element={<Navigate to="/account-settings/payments" replace />} />
        <Route path="/account/settings/languages" element={<Navigate to="/account-settings/languages" replace />} />
        <Route path="/account-settings" element={<AccountSettingsLayout />}>
          <Route index element={<Navigate to="personal-info" replace />} />
          <Route path="personal-info" element={<PersonalInformationSection />} />
          <Route path="login-security" element={<LoginSecuritySection />} />
          <Route path="privacy" element={<PrivacySection />} />
          <Route path="notifications" element={<AccountNotificationsSection />} />
          <Route path="payments" element={<AccountSettingsPlaceholder section="navPayments" />} />
          <Route path="languages" element={<AccountLanguagesSection />} />
        </Route>
        <Route path="/help" element={<HelpPage />} />
        <Route path="/gift-cards" element={<GiftCardsPage />} />
        <Route path="/host/refer" element={<ReferHostPage />} />
        <Route path="/host/cohost" element={<CohostPage />} />
        <Route path="/host/become" element={<BecomeHostPage />} />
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
