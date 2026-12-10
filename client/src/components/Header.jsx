import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Menu, MessageCircle, ShoppingBag, User, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useStore } from '../context/StoreContext';

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { cartSummary, wishlist, setIsCartOpen, settings, customer } = useStore();
  const location = useLocation();
  const navigate = useNavigate();

  const handleAnchorNav = (e, hash) => {
    e.preventDefault();
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const navLinkClass =
    'text-[13px] font-medium text-[#1E261B]/80 hover:text-[#1E261B] transition-colors relative py-1';

  return (
    <header className="sticky top-0 z-40 store-glass border-b border-[#D5DEC9]/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
        {/* Left: Mobile menu button + Brand Logo */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="md:hidden p-2 -ml-2 rounded-full text-[#1E261B] hover:bg-[#D5DEC9]/40 transition-colors"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link to="/" className="flex items-center" aria-label="Universal Fragrance Home">
            <BrandLogo />
          </Link>
        </div>

        {/* Center: Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
          <Link
            to="/"
            className={`${navLinkClass} ${
              location.pathname === '/' ? 'text-[#1E261B] font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[1.5px] after:bg-[#E8412C]' : ''
            }`}
          >
            Home
          </Link>
          <a href="/#shop" onClick={(e) => handleAnchorNav(e, 'shop')} className={navLinkClass}>
            Shop All
          </a>
          <a href="/#box" onClick={(e) => handleAnchorNav(e, 'box')} className={navLinkClass}>
            Make Your Box
          </a>
          <Link
            to="/compare"
            className={`${navLinkClass} ${
              location.pathname === '/compare' ? 'text-[#1E261B] font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[1.5px] after:bg-[#E8412C]' : ''
            }`}
          >
            Compare
          </Link>
          <Link
            to="/track"
            className={`${navLinkClass} ${
              location.pathname === '/track' ? 'text-[#1E261B] font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[1.5px] after:bg-[#E8412C]' : ''
            }`}
          >
            Track Order
          </Link>
          <a href="/#contact" onClick={(e) => handleAnchorNav(e, 'contact')} className={navLinkClass}>
            Contact Us
          </a>
        </nav>

        {/* Right: Utility Icons */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Link
            to={customer ? '/account' : '/login'}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#D5DEC9] bg-white/80 hover:border-[#E8412C] text-xs font-semibold text-[#1E261B] transition-colors"
            aria-label={customer ? 'My account' : 'Sign in'}
          >
            <User className="w-3.5 h-3.5 text-[#E8412C]" />
            <span>{customer ? customer.name.split(' ')[0] : 'Sign in'}</span>
          </Link>

          <Link
            to="/wishlist"
            className="relative p-2 rounded-full text-[#1E261B]/80 hover:text-[#1E261B] hover:bg-[#D5DEC9]/40 transition-colors"
            aria-label="Saved scents"
            title="Wishlist"
          >
            <Heart className="w-[19px] h-[19px]" strokeWidth={1.75} />
            {wishlist.length > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#1E261B] text-white text-[10px] font-bold flex items-center justify-center">
                {wishlist.length}
              </span>
            )}
          </Link>

          <a
            href={`https://wa.me/${settings.whatsapp_number}`}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 rounded-full text-[#1E261B]/80 hover:text-[#1E261B] hover:bg-[#D5DEC9]/40 transition-colors"
            aria-label="Chat on WhatsApp"
            title={`WhatsApp ${settings.whatsapp_display}`}
          >
            <MessageCircle className="w-[19px] h-[19px]" strokeWidth={1.75} />
          </a>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="relative p-2 rounded-full text-[#1E261B]/80 hover:text-[#1E261B] hover:bg-[#D5DEC9]/40 transition-colors cursor-pointer"
            aria-label="Open shopping bag"
            title="Your bag"
          >
            <ShoppingBag className="w-[19px] h-[19px]" strokeWidth={1.75} />
            {cartSummary.count > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E8412C] text-white text-[10px] font-bold flex items-center justify-center">
                {cartSummary.count}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#1E261B]/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-[#F7F5EF] h-full shadow-2xl p-6 flex flex-col justify-between z-10">
            <div>
              <div className="flex items-center justify-between pb-6 border-b border-[#D5DEC9]">
                <BrandLogo />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-2 rounded-full hover:bg-[#D5DEC9]/50"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="mt-6 flex flex-col gap-4" aria-label="Mobile navigation">
                <Link
                  to="/"
                  onClick={() => setMobileOpen(false)}
                  className="text-base font-medium text-[#1E261B] py-1"
                >
                  Home
                </Link>
                <a
                  href="/#shop"
                  onClick={(e) => handleAnchorNav(e, 'shop')}
                  className="text-base font-medium text-[#1E261B] py-1"
                >
                  Shop All
                </a>
                <a
                  href="/#box"
                  onClick={(e) => handleAnchorNav(e, 'box')}
                  className="text-base font-medium text-[#1E261B] py-1"
                >
                  Make Your Box
                </a>
                <Link
                  to="/compare"
                  onClick={() => setMobileOpen(false)}
                  className="text-base font-medium text-[#1E261B] py-1"
                >
                  Compare Scents
                </Link>
                <Link
                  to="/track"
                  onClick={() => setMobileOpen(false)}
                  className="text-base font-medium text-[#1E261B] py-1"
                >
                  Track Order
                </Link>
                <Link
                  to="/wishlist"
                  onClick={() => setMobileOpen(false)}
                  className="text-base font-medium text-[#1E261B] py-1"
                >
                  Saved Scents ({wishlist.length})
                </Link>
                <Link
                  to={customer ? '/account' : '/login'}
                  onClick={() => setMobileOpen(false)}
                  className="text-base font-semibold text-[#E8412C] py-1"
                >
                  {customer ? `My Account (${customer.name.split(' ')[0]})` : 'Sign In / My Account'}
                </Link>
                <a
                  href="/#contact"
                  onClick={(e) => handleAnchorNav(e, 'contact')}
                  className="text-base font-medium text-[#1E261B] py-1"
                >
                  Contact Us
                </a>
              </nav>
            </div>
            <div className="pt-6 border-t border-[#D5DEC9] text-xs text-[#53604E] space-y-2">
              <p>Free shipping above ₹{settings.free_shipping_threshold.toLocaleString('en-IN')}</p>
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="inline-block text-[#E8412C] font-semibold"
              >
                Store Admin →
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
