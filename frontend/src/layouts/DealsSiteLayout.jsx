import { useLayoutEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import DealQueryModal from '../components/DealQueryModal';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import { dismissSeoSnapshot, isListingPath } from '../utils/seoSnapshot';

export default function DealsSiteLayout() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    if (!isListingPath(pathname)) dismissSeoSnapshot();
  }, [pathname]);

  const dealPage = /^\/deal\/\d+/.test(pathname);

  return (
    <div className={`min-h-screen bg-gray-50 flex flex-col ${dealPage ? 'pb-28 md:pb-0' : ''}`}>
      <SiteHeader />
      <div className="flex-1">
        <Outlet />
      </div>
      <SiteFooter />
      <DealQueryModal />
    </div>
  );
}
