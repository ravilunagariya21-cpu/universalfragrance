import React from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  ExternalLink,
  Gift,
  Globe,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  PackageSearch,
  Phone,
  Share2,
  Youtube
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useStore } from '../context/StoreContext';

export function ConnectPage() {
  const { settings } = useStore();

  const links = [
    {
      label: 'Shop Official Website',
      sub: 'Perfumes, Pure Attar, Solid Balm & Car Fresheners',
      to: '/',
      internal: true,
      icon: Globe
    },
    {
      label: 'Make Your Own Box (2–6 Scents)',
      sub: 'Build a custom fragrance gift combo',
      to: '/#box',
      internal: true,
      icon: Gift
    },
    {
      label: 'Track Your Order',
      sub: 'Check live dispatch & courier updates',
      to: '/track',
      internal: true,
      icon: PackageSearch
    },
    settings.instagram_url && {
      label: `Instagram (${settings.instagram_handle || '@universalfragrance_'})`,
      sub: 'New launches, layering tips & reels',
      href: settings.instagram_url,
      icon: Instagram
    },
    settings.facebook_url && {
      label: 'Facebook',
      sub: 'Follow Universal Fragrance updates',
      href: settings.facebook_url,
      icon: Share2
    },
    settings.youtube_url && {
      label: 'YouTube',
      sub: 'Watch scent stories & studio videos',
      href: settings.youtube_url,
      icon: Youtube
    },
    settings.extra_link_label &&
      settings.extra_link_url && {
        label: settings.extra_link_label,
        sub: settings.extra_link_url,
        href: settings.extra_link_url.startsWith('/') ? undefined : settings.extra_link_url,
        to: settings.extra_link_url.startsWith('/') ? settings.extra_link_url : undefined,
        internal: settings.extra_link_url.startsWith('/'),
        icon: ExternalLink
      },
    {
      label: `WhatsApp Us (${settings.whatsapp_display})`,
      sub: 'Direct studio support & bulk gifting',
      href: `https://wa.me/${settings.whatsapp_number}`,
      icon: MessageCircle
    }
  ].filter(Boolean);

  return (
    <main className="min-h-[82vh] bg-gradient-to-b from-[#F7F5EF] via-[#FCFBF7] to-[#F4EBDD] py-12 sm:py-16 px-4">
      <div className="max-w-lg mx-auto space-y-6">
        <div className="rounded-3xl bg-white border border-[#D5DEC9] p-7 sm:p-8 text-center shadow-sm space-y-3">
          <BrandLogo />
          <p className="eyebrow pt-2">SCENT STUDIO · CONNECT WITH US</p>
          <p className="text-sm text-[#53604E] leading-relaxed">
            {settings.store_tagline}
          </p>
          {(settings.contact_email || settings.store_address || settings.contact_phones || settings.business_hours) && (
            <div className="pt-2 flex flex-col items-center gap-1.5 text-xs text-[#53604E]">
              {settings.contact_phones && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#E8412C] shrink-0" />
                  <span>{settings.contact_phones}</span>
                </span>
              )}
              {settings.contact_email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#E8412C] shrink-0" />
                  {settings.contact_email}
                </span>
              )}
              {settings.store_address && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#E8412C] shrink-0" />
                  <span>{settings.store_address}</span>
                </span>
              )}
              {settings.business_hours && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#E8412C] shrink-0" />
                  <span>{settings.business_hours}</span>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="space-y-3">
          {links.map((item, idx) => {
            const Icon = item.icon;
            const inner = (
              <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-[#D5DEC9] hover:border-[#E8412C] hover:shadow-sm transition-all">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#F7F5EF] border border-[#D5DEC9] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-[#E8412C]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1E261B] truncate">{item.label}</p>
                    <p className="text-xs text-[#53604E] truncate">{item.sub}</p>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-[#53604E] shrink-0" />
              </div>
            );

            if (item.internal) {
              return (
                <Link key={idx} to={item.to} className="block">
                  {inner}
                </Link>
              );
            }
            return (
              <a
                key={idx}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
              >
                {inner}
              </a>
            );
          })}
        </div>
      </div>
    </main>
  );
}
