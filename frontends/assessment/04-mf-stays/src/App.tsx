import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { RequireHost } from './components/RequireHost';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { ListingPhotoTourPage } from './pages/ListingPhotoTourPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { TripsPage } from './pages/TripsPage';
import { WishlistPage } from './pages/WishlistPage';
import { WishlistCollectionPage } from './pages/WishlistCollectionPage';
import { ProfilePage } from './pages/ProfilePage';
import { HostListingsPage, HostNewListingPage, HostReservationsPage } from './pages/HostPages';
import { HostProfilePage } from './pages/HostProfilePage';
import { FeaturePlaceholderPage } from './pages/FeaturePlaceholderPage';
import { PLACEHOLDER_FEATURES } from './config/placeholderFeatures';

function AppShell() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  return (
    <>
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/listing/:id" element={<ListingDetailPage />} />
        <Route path="/listing/:id/photos" element={<ListingPhotoTourPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/trips" element={<TripsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/wishlist" element={<WishlistPage />} />
        <Route path="/wishlist/:collectionId" element={<WishlistCollectionPage />} />
        <Route path="/host/new-listing" element={<HostNewListingPage />} />
        <Route
          path="/host/listings"
          element={
            <RequireHost>
              <HostListingsPage />
            </RequireHost>
          }
        />
        {/* Session manager UI removed from nav — redirect legacy workflow links */}
        <Route path="/host/sessions" element={<Navigate to="/host/reservations" replace />} />
        <Route
          path="/host/reservations"
          element={
            <RequireHost>
              <HostReservationsPage />
            </RequireHost>
          }
        />
        {PLACEHOLDER_FEATURES.map((f) => (
          <Route
            key={f.path}
            path={f.path}
            element={<FeaturePlaceholderPage featureKey={f.featureKey} icon={f.icon} />}
          />
        ))}
        <Route path="/host/:id" element={<HostProfilePage />} />
        <Route path="*" element={<FeaturePlaceholderPage />} />
      </Routes>
      {!isHome && <Footer />}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename="/stays">
        <AppShell />
      </BrowserRouter>
    </AuthProvider>
  );
}
