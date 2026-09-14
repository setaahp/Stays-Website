import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CurrencyProvider } from './context/CurrencyContext';
import { LocaleProvider } from './i18n/LocaleContext';
import { EmailVerificationBanner } from './components/EmailVerificationBanner';
import { Header } from './components/Header';
import { HostNav } from './components/HostNav';
import { Footer } from './components/Footer';
import { RequireHost } from './components/RequireHost';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { SearchFiltersProvider } from './context/SearchFiltersContext';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { AdminShabaReviewPage } from './pages/AdminShabaReviewPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { DetailErrorBoundary } from './components/detail/DetailErrorBoundary';
import { ListingPhotoTourPage } from './pages/ListingPhotoTourPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { TripsPage } from './pages/TripsPage';
import { WishlistPage } from './pages/WishlistPage';
import { WishlistCollectionPage } from './pages/WishlistCollectionPage';
import { SharedWishlistPage } from './pages/SharedWishlistPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProfileEditPage } from './pages/ProfileEditPage';
import { HostReservationsPage } from './pages/HostPages';
import { HostDashboardPage } from './pages/HostDashboardPage';
import { HostTodayPage } from './pages/HostTodayPage';
import { GuestBookingDetailPage, HostBookingDetailPage } from './pages/BookingDetailPage';
import { ToastProvider } from './components/Toast';
import { WizardFeedbackProvider } from './components/becomeHost/WizardFeedback';
import { HostCalendarPage } from './pages/HostCalendarPage';
import { HostCalendarHubPage } from './pages/HostCalendarHubPage';
import { HostProfilePage } from './pages/HostProfilePage';
import { HostEarningsPage } from './pages/HostEarningsPage';
import { HostPayoutSettingsSection } from './pages/HostPayoutSettingsSection';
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
import { NotFoundPage } from './pages/NotFoundPage';
import { BecomeHostChooser, HostNewListingPage } from './pages/BecomeHostPage';
import { BecomeHostFlowRedirect } from './components/becomeHost/BecomeHostFlowRedirect';
import { WizardLocaleLock } from './components/becomeHost/WizardLocaleLock';
import { BecomeHostShell } from './becomeHost/BecomeHostShell';
import { BecomeHostAddressPage } from './pages/BecomeHostAddressPage';
import { AboutYourPlacePage } from './pages/AboutYourPlacePage';
import { StructurePage } from './pages/StructurePage';
import { PrivacyTypePage } from './pages/PrivacyTypePage';
import { LocationPage } from './pages/LocationPage';
import { FloorPlanPage } from './pages/FloorPlanPage';
import { BathroomsPage } from './pages/BathroomsPage';
import { OccupancyPage } from './pages/OccupancyPage';
import { StandOutPage } from './pages/StandOutPage';
import { AmenitiesPage } from './pages/AmenitiesPage';
import { PhotosPage } from './pages/PhotosPage';
import { TitlePage } from './pages/TitlePage';
import { DescriptionPage } from './pages/DescriptionPage';
import { FinishSetupPage } from './pages/FinishSetupPage';
import { InstantBookPage } from './pages/InstantBookPage';
import { PricingPage } from './pages/PricingPage';
import { DiscountPage } from './pages/DiscountPage';
import { LegalPage } from './pages/LegalPage';
import { KnowYourCustomerPage } from './pages/KnowYourCustomerPage';
import { ServiceCategoryPage } from './pages/ServiceCategoryPage';
import { ServiceLocationPage } from './pages/ServiceLocationPage';
import { ServiceIntroPage } from './pages/ServiceIntroPage';
import { ServiceHostExperiencePage } from './pages/ServiceHostExperiencePage';
import { ServiceHostQualificationsPage } from './pages/ServiceHostQualificationsPage';
import { ServiceOnlineProfilesPage } from './pages/ServiceOnlineProfilesPage';
import { ServiceBusinessTypePage } from './pages/ServiceBusinessTypePage';
import { ServiceLocationStep2Page } from './pages/ServiceLocationStep2Page';
import { ServiceOfferingsIntroPage } from './pages/ServiceOfferingsIntroPage';
import { ServiceHostPhotosPage } from './pages/ServiceHostPhotosPage';
import { ServiceOfferingsPage } from './pages/ServiceOfferingsPage';
import { ServiceAvailabilityPage } from './pages/ServiceAvailabilityPage';
import { ServiceDiscountsPage } from './pages/ServiceDiscountsPage';
import { ServiceLegalQuestionsPage } from './pages/ServiceLegalQuestionsPage';
import { ServiceDescriptionPage } from './pages/ServiceDescriptionPage';
import { ServiceReviewPage } from './pages/ServiceReviewPage';
import { ExperienceCategoryPage } from './pages/ExperienceCategoryPage';
import { ExperienceSubcategoryPage } from './pages/ExperienceSubcategoryPage';
import { ExperienceLocationPage } from './pages/ExperienceLocationPage';
import { ExperienceIntroPage } from './pages/ExperienceIntroPage';
import { ExperienceHostExperiencePage } from './pages/ExperienceHostExperiencePage';
import { ExperienceHostQualificationsPage } from './pages/ExperienceHostQualificationsPage';
import { ExperienceOnlineProfilesPage } from './pages/ExperienceOnlineProfilesPage';
import { ExperienceBusinessTypePage } from './pages/ExperienceBusinessTypePage';
import { ExperienceLocationStep2Page } from './pages/ExperienceLocationStep2Page';
import { ExperienceAgendaPage } from './pages/ExperienceAgendaPage';
import { ExperienceGroupSizePage } from './pages/ExperienceGroupSizePage';
import { ExperiencePricingPage } from './pages/ExperiencePricingPage';
import { ExperienceLegalQuestionsPage } from './pages/ExperienceLegalQuestionsPage';
import { ExperienceIncludedItemsPage } from './pages/ExperienceIncludedItemsPage';
import { ExperienceDiscountsPage } from './pages/ExperienceDiscountsPage';
import { ExperienceHostPhotosPage } from './pages/ExperienceHostPhotosPage';
import { ExperienceDescriptionPage } from './pages/ExperienceDescriptionPage';
import { ExperienceReviewPage } from './pages/ExperienceReviewPage';

/** UI route is singular `/listing/:id`; plural `/listings/:id` is a common miss (matches API path). */
function RedirectPluralListing({ photos = false }: { photos?: boolean }) {
  const { id } = useParams();
  return <Navigate to={photos ? `/listing/${id}/photos` : `/listing/${id}`} replace />;
}

function AppShell() {
  const { pathname } = useLocation();
  const { isHostMode } = useAuth();
  const isHome = pathname === '/';
  const hideChrome =
    pathname.startsWith('/host/become') ||
    pathname.startsWith('/host/new-listing') ||
    pathname.startsWith('/become-a-host') ||
    pathname.startsWith('/services/become-a-host') ||
    pathname.startsWith('/experiences/become-a-host');
  const showHostNav = isHostMode && !hideChrome;

  useEffect(() => {
    if (hideChrome) return;
    // Defensive cleanup: if a wizard/chooser class leaks, header/search can remain hidden.
    document.body.classList.remove('become-host-open', 'become-host-chooser-lock', 'host-wizard-open');
    document.body.style.removeProperty('overflow');
    document.documentElement.style.removeProperty('overflow');
  }, [hideChrome]);

  return (
    <SearchFiltersProvider>
      <WizardLocaleLock />
      {!hideChrome && <Header />}
      {showHostNav && <HostNav />}
      {!hideChrome && <EmailVerificationBanner />}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/listing/:id" element={<DetailErrorBoundary><ListingDetailPage /></DetailErrorBoundary>} />
        <Route path="/listing/:id/photos" element={<ListingPhotoTourPage />} />
        <Route path="/listings/:id" element={<RedirectPluralListing />} />
        <Route path="/listings/:id/photos" element={<RedirectPluralListing photos />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/admin/shaba" element={<AdminShabaReviewPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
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
          <Route path="payments" element={<HostPayoutSettingsSection />} />
          <Route path="languages" element={<AccountLanguagesSection />} />
        </Route>
        <Route path="/help" element={<HelpPage />} />
        <Route path="/gift-cards" element={<GiftCardsPage />} />
        <Route path="/host/refer" element={<ReferHostPage />} />
        <Route path="/host/cohost" element={<CohostPage />} />
        <Route path="/host/become" element={<BecomeHostShell />}>
          <Route index element={<BecomeHostChooser />} />
          <Route path="stay" element={<Navigate to="/become-a-host/address" replace />} />
          <Route path="experience" element={<BecomeHostFlowRedirect kind="experience" />} />
          <Route path="service" element={<BecomeHostFlowRedirect kind="service" />} />
        </Route>
        <Route path="/become-a-host" element={<Navigate to="/become-a-host/address" replace />} />
        <Route path="/become-a-host/address" element={<BecomeHostAddressPage />} />
        <Route path="/become-a-host/:id/about-your-place" element={<AboutYourPlacePage />} />
        <Route path="/become-a-host/:id/structure" element={<StructurePage />} />
        <Route path="/become-a-host/:id/privacy-type" element={<PrivacyTypePage />} />
        <Route path="/become-a-host/:id/location" element={<LocationPage />} />
        <Route path="/become-a-host/:id/floor-plan" element={<FloorPlanPage />} />
        <Route path="/become-a-host/:id/bathrooms" element={<BathroomsPage />} />
        <Route path="/become-a-host/:id/occupancy" element={<OccupancyPage />} />
        <Route path="/become-a-host/:id/stand-out" element={<StandOutPage />} />
        <Route path="/become-a-host/:id/amenities" element={<AmenitiesPage />} />
        <Route path="/become-a-host/:id/photos" element={<PhotosPage />} />
        <Route path="/become-a-host/:id/title" element={<TitlePage />} />
        <Route path="/become-a-host/:id/description" element={<DescriptionPage />} />
        <Route path="/become-a-host/:id/finish-setup" element={<FinishSetupPage />} />
        <Route path="/become-a-host/:id/instant-book" element={<InstantBookPage />} />
        <Route path="/become-a-host/:id/pricing" element={<PricingPage />} />
        <Route path="/become-a-host/:id/discount" element={<DiscountPage />} />
        <Route path="/become-a-host/:id/legal" element={<LegalPage />} />
        <Route path="/become-a-host/:id/know-your-customer" element={<KnowYourCustomerPage />} />
        <Route path="/services/become-a-host/:id/category" element={<ServiceCategoryPage />} />
        <Route path="/services/become-a-host/:id/location" element={<ServiceLocationPage />} />
        <Route path="/services/become-a-host/:id/intro" element={<ServiceIntroPage />} />
        <Route path="/services/become-a-host/:id/host-experience" element={<ServiceHostExperiencePage />} />
        <Route path="/services/become-a-host/:id/host-qualifications" element={<ServiceHostQualificationsPage />} />
        <Route path="/services/become-a-host/:id/online-profiles" element={<ServiceOnlineProfilesPage />} />
        <Route path="/services/become-a-host/:id/business-type" element={<ServiceBusinessTypePage />} />
        <Route path="/services/become-a-host/:id/location-step2" element={<ServiceLocationStep2Page />} />
        <Route path="/services/become-a-host/:id/offerings-intro" element={<ServiceOfferingsIntroPage />} />
        <Route path="/services/become-a-host/:id/photos" element={<ServiceHostPhotosPage />} />
        <Route path="/services/become-a-host/:id/offerings" element={<ServiceOfferingsPage />} />
        <Route path="/services/become-a-host/:id/availability" element={<ServiceAvailabilityPage />} />
        <Route path="/services/become-a-host/:id/discounts" element={<ServiceDiscountsPage />} />
        <Route path="/services/become-a-host/:id/legal-questions" element={<ServiceLegalQuestionsPage />} />
        <Route path="/services/become-a-host/:id/description" element={<ServiceDescriptionPage />} />
        <Route path="/services/become-a-host/:id/review" element={<ServiceReviewPage />} />
        <Route path="/experiences/become-a-host/:id/category" element={<ExperienceCategoryPage />} />
        <Route path="/experiences/become-a-host/:id/subcategory" element={<ExperienceSubcategoryPage />} />
        <Route path="/experiences/become-a-host/:id/location" element={<ExperienceLocationPage />} />
        <Route path="/experiences/become-a-host/:id/intro" element={<ExperienceIntroPage />} />
        <Route path="/experiences/become-a-host/:id/host-experience" element={<ExperienceHostExperiencePage />} />
        <Route path="/experiences/become-a-host/:id/host-qualifications" element={<ExperienceHostQualificationsPage />} />
        <Route path="/experiences/become-a-host/:id/online-profiles" element={<ExperienceOnlineProfilesPage />} />
        <Route path="/experiences/become-a-host/:id/business-type" element={<ExperienceBusinessTypePage />} />
        <Route path="/experiences/become-a-host/:id/location-step2" element={<ExperienceLocationStep2Page />} />
        <Route path="/experiences/become-a-host/:id/agenda" element={<ExperienceAgendaPage />} />
        <Route path="/experiences/become-a-host/:id/group-size" element={<ExperienceGroupSizePage />} />
        <Route path="/experiences/become-a-host/:id/pricing" element={<ExperiencePricingPage />} />
        <Route path="/experiences/become-a-host/:id/legal-questions" element={<ExperienceLegalQuestionsPage />} />
        <Route path="/experiences/become-a-host/:id/included-items" element={<ExperienceIncludedItemsPage />} />
        <Route path="/experiences/become-a-host/:id/discounts" element={<ExperienceDiscountsPage />} />
        <Route path="/experiences/become-a-host/:id/photos" element={<ExperienceHostPhotosPage />} />
        <Route path="/experiences/become-a-host/:id/description" element={<ExperienceDescriptionPage />} />
        <Route path="/experiences/become-a-host/:id/review" element={<ExperienceReviewPage />} />
        <Route path="/become-a-host/experience" element={<BecomeHostFlowRedirect kind="experience" />} />
        <Route path="/become-a-host/service" element={<BecomeHostFlowRedirect kind="service" />} />
        <Route path="/host/new-listing" element={<HostNewListingPage />} />
        <Route
          path="/host/today"
          element={
            <RequireHost>
              <HostTodayPage />
            </RequireHost>
          }
        />
        <Route
          path="/host/calendar"
          element={
            <RequireHost>
              <HostCalendarHubPage />
            </RequireHost>
          }
        />
        <Route
          path="/host/messages"
          element={
            <RequireHost>
              <MessagesPage />
            </RequireHost>
          }
        />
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
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      {!isHome && !hideChrome && <Footer />}
    </SearchFiltersProvider>
  );
}

export default function App() {
  return (
    <LocaleProvider>
      <CurrencyProvider>
        <AuthProvider>
          <ToastProvider>
            <WizardFeedbackProvider>
              <BrowserRouter basename="/stays">
                <AppShell />
              </BrowserRouter>
            </WizardFeedbackProvider>
          </ToastProvider>
        </AuthProvider>
      </CurrencyProvider>
    </LocaleProvider>
  );
}
