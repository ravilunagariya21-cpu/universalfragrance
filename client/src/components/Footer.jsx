import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Phone, MessageCircle, Truck, Mail, MapPin, Clock } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useStore } from '../context/StoreContext';

export function Footer() {
  const { settings } = useStore();
  const location = useLocation();
  const navigate = useNavigate();

  const goShopCategory = (category) => {
    if (location.pathname !== '/') {
      navigate(`/?type=${category}#shop`);
    } else {
      window.dispatchEvent(new CustomEvent('uf:select-category', { detail: category }));
      document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <footer id="contact" className="bg-[#1E261B] text-[#F7F5EF] pt-16 pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-[#F7F5EF]/12">
          {/* Column 1: Brand */}
          <div className="space-y-4">
            <BrandLogo dark />
            <p className="text-sm text-[#9CAF88] leading-relaxed max-w-xs">
              {settings.store_tagline}
            </p>
          </div>

          {/* Column 2: Contact Us */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-bold tracking-[0.22em] uppercase text-[#9CAF88]">
              Contact Us
            </h3>
            <ul className="space-y-2.5 text-sm text-[#F7F5EF]/85">
              <li>
                <a
                  href={`https://wa.me/${settings.whatsapp_number}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 hover:text-[#E7EDE0] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#9CAF88]" />
                  WhatsApp {settings.whatsapp_display}
                </a>
              </li>
              <li>
                <a
                  href={`tel:+${settings.whatsapp_number}`}
                  className="inline-flex items-center gap-2 hover:text-[#E7EDE0] transition-colors"
                >
                  <Phone className="w-4 h-4 text-[#9CAF88]" />
                  {settings.whatsapp_display}
                </a>
              </li>
              {settings.contact_phones && (
                <li className="text-xs text-[#9CAF88] leading-relaxed pl-6">
                  {settings.contact_phones}
                </li>
              )}
              {settings.contact_email && (
                <li>
                  <a
                    href={`mailto:${settings.contact_email}`}
                    className="inline-flex items-center gap-2 text-xs text-[#9CAF88] hover:text-[#E7EDE0] transition-colors"
                  >
                    <Mail className="w-4 h-4 shrink-0" />
                    {settings.contact_email}
                  </a>
                </li>
              )}
              {settings.store_address && (
                <li className="inline-flex items-start gap-2 text-xs text-[#9CAF88] leading-relaxed pt-0.5">
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{settings.store_address}</span>
                </li>
              )}
              {settings.business_hours && (
                <li className="inline-flex items-start gap-2 text-xs text-[#9CAF88] leading-relaxed">
                  <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{settings.business_hours}</span>
                </li>
              )}
              <li className="inline-flex items-center gap-2 text-[#9CAF88] text-xs pt-1">
                <Truck className="w-4 h-4 shrink-0" />
                Delivered by {settings.courier_partner}
              </li>
            </ul>
          </div>

          {/* Column 3: Shop */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-bold tracking-[0.22em] uppercase text-[#9CAF88]">
              Shop
            </h3>
            <ul className="space-y-2 text-sm text-[#F7F5EF]/85">
              <li>
                <button
                  type="button"
                  onClick={() => goShopCategory('perfume')}
                  className="hover:text-[#E7EDE0] transition-colors cursor-pointer"
                >
                  Perfumes
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goShopCategory('attar')}
                  className="hover:text-[#E7EDE0] transition-colors cursor-pointer"
                >
                  Attar (6 ml)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goShopCategory('solid_perfume')}
                  className="hover:text-[#E7EDE0] transition-colors cursor-pointer"
                >
                  Solid Perfume (12 gm)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goShopCategory('car_freshener')}
                  className="hover:text-[#E7EDE0] transition-colors cursor-pointer"
                >
                  Car Freshener (10 ml)
                </button>
              </li>
              <li>
                <a
                  href="/#box"
                  onClick={(e) => {
                    e.preventDefault();
                    if (location.pathname !== '/') {
                      navigate('/');
                      setTimeout(() => document.getElementById('box')?.scrollIntoView({ behavior: 'smooth' }), 120);
                    } else {
                      document.getElementById('box')?.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  className="hover:text-[#E7EDE0] transition-colors"
                >
                  Make Your Own Box
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Help */}
          <div className="space-y-3">
            <h3 className="text-[11px] font-bold tracking-[0.22em] uppercase text-[#9CAF88]">
              Help
            </h3>
            <ul className="space-y-2 text-sm text-[#F7F5EF]/85">
              <li>
                <Link to="/track" className="hover:text-[#E7EDE0] transition-colors">
                  Track your order
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-[#E7EDE0] transition-colors">
                  Your bag
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className="hover:text-[#E7EDE0] transition-colors">
                  Saved scents
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[#E7EDE0] transition-colors text-[#9CAF88]">
                  Store admin
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9CAF88]/80">
          <p>© {new Date().getFullYear()} UNIVERSAL FRAGRANCE · All rights reserved</p>
          <p>Handcrafted perfumes & pure attar · India</p>
        </div>
      </div>
    </footer>
  );
}
