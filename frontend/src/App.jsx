import { Routes, Route } from 'react-router-dom';
import DealsSiteLayout from './layouts/DealsSiteLayout';
import HomePage from './pages/HomePage';
import DealLandingPage from './pages/DealLandingPage';
import TodaysDealsPage from './pages/TodaysDealsPage';
import CategoryPage from './pages/CategoryPage';
import BrandPage from './pages/BrandPage';
import LandingPage from './pages/LandingPage';
import CollectionLandingPage from './pages/CollectionLandingPage';
import EvergreenLandingPage from './pages/EvergreenLandingPage';
import NotFoundPage from './pages/NotFoundPage';
import ContactPage from './pages/ContactPage';
import TermsPage from './pages/TermsPage';
import PrivacyPage from './pages/PrivacyPage';
import HowItWorksPage from './pages/HowItWorksPage';
import ShareChargeApp from './pages/ShareChargeApp';

/**
 * Public storefront SPA only (/). Admin runs from a separate bundle (admin.html) at /admin/*.
 */
function App() {
  return (
    <Routes>
      <Route path="/app" element={<ShareChargeApp />} />
      <Route path="/app/:role" element={<ShareChargeApp />} />
      <Route path="/" element={<DealsSiteLayout />}>
        <Route index element={<HomePage />} />
        <Route path="deal/:dealId" element={<DealLandingPage />} />
        <Route path="todays-deals" element={<TodaysDealsPage />} />
        <Route path="today" element={<TodaysDealsPage />} />
        <Route path="new" element={<TodaysDealsPage />} />
        <Route path="category/:categorySlug" element={<CategoryPage />} />
        <Route path="brand/:brandSlug" element={<BrandPage />} />
        <Route path="designer-sale" element={<LandingPage />} />
        <Route path="luxury-watches-sale" element={<LandingPage />} />
        <Route path="designer-bags-sale" element={<LandingPage />} />
        <Route path="gifts-under-100" element={<CollectionLandingPage />} />
        <Route path="best-watches-under-100" element={<CollectionLandingPage />} />
        <Route path="best-sunglasses-under-150" element={<CollectionLandingPage />} />
        <Route path="end-of-year-sale" element={<CollectionLandingPage />} />
        <Route path="deals/:slug" element={<EvergreenLandingPage />} />
        <Route path="deals" element={<NotFoundPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="how-it-works" element={<HowItWorksPage />} />
        <Route path="about" element={<HowItWorksPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default App;
