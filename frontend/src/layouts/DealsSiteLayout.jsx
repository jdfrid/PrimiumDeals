import { useLayoutEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import DealQueryModal from '../components/DealQueryModal';
import { dismissSeoSnapshot, isListingPath } from '../utils/seoSnapshot';

export default function DealsSiteLayout() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    if (!isListingPath(pathname)) dismissSeoSnapshot();
  }, [pathname]);

  return (
    <>
      <Outlet />
      <DealQueryModal />
    </>
  );
}
