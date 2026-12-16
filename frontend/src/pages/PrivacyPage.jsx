import { ArrowLeft, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import SiteLogo from '../components/SiteLogo';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <SiteLogo variant="light" size="md" />
          <Link to="/" className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors text-sm">
            <ArrowLeft size={18} />
            <span>Back to Deals</span>
          </Link>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="bg-white rounded-2xl shadow-sm p-8 md:p-12">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
              <Shield size={24} className="text-blue-600" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Privacy Policy</h1>
          </div>
          <p className="text-gray-500 mb-8">Last updated: December 16, 2026</p>

          <div className="space-y-6 text-gray-700 leading-relaxed">
            <p>
              DealsLuxy is operated by Yaakov Friedman in Israel. This page explains what the site collects when you browse deals, join the newsletter, or send a message.
            </p>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Analytics cookies</h2>
              <p>
                The site uses Google Analytics 4 (property G-07H9H3Q3M9). Google may set cookies such as <code>_ga</code> to recognize a browser and count visits, pages, and events like outbound clicks and newsletter signups. Those cookies are used to understand which listings people open. You can block them in your browser or with a Google Analytics opt-out extension. IP addresses may be processed by Google as described in Google’s privacy policy.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Newsletter</h2>
              <p>
                If you subscribe, we store the email address you enter, the date, and whether the signup came from the footer or the popup. We use that address to send deal messages. Each message includes an unsubscribe link. Unsubscribing marks the address inactive. We do not sell the list.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Contact form</h2>
              <p>
                The contact form stores your name, email address, subject, message, and the IP address of the request so we can reply and limit abuse. Messages are kept in the site database and read by the site operator.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Affiliate links</h2>
              <p>
                Deal buttons go through DealsLuxy and then to the seller on eBay, AliExpress or other marketplaces. The marketplace may set its own cookies and pay a commission if you buy. That commission does not change the price. The seller’s site has its own privacy policy, which applies once you leave DealsLuxy.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-2">How long data is kept</h2>
              <p>
                Newsletter addresses stay until you unsubscribe or ask for deletion. Contact messages stay until they are deleted from the admin inbox. Analytics data is retained by Google under its own retention settings.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Your requests</h2>
              <p>
                To access, correct, or delete the email or messages we store, use the contact form and say which address to change. You can also unsubscribe from the newsletter without contacting us.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Contact</h2>
              <p>
                Yaakov Friedman, Israel. Use the <Link to="/contact" className="text-orange-600 hover:underline">contact form</Link> for privacy requests.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
