"use client";

import React, { useEffect } from "react";
import {
  X,
  CheckCircle2,
  Mail,
  Phone,
  MessageSquare,
  Globe,
  MapPin,
} from "lucide-react";
import { ServiceProvider } from "@/types/marketing";

interface ProviderProfileModalProps {
  provider: ServiceProvider | null;
  onClose: () => void;
}

export default function ProviderProfileModal({
  provider,
  onClose,
}: ProviderProfileModalProps) {
  useEffect(() => {
    if (!provider) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [provider, onClose]);

  if (!provider) return null;

  return (
    <div
      className="fixed inset-0 z-[160] flex items-center justify-center bg-[#10291f]/55 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="provider-profile-title"
        className="flex max-h-[min(740px,calc(100dvh-24px))] w-full max-w-[600px] flex-col overflow-hidden rounded-[24px] border border-[#dce7de] bg-white shadow-[0_24px_80px_rgba(12,35,25,0.30)]"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Modal Top Bar */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[#e8eee9] bg-[linear-gradient(110deg,#f8fbf8,#ffffff)] px-5 py-4 sm:px-6">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#668076]">
              SERVICE PROVIDER
            </p>
            <h3 id="provider-profile-title" className="mt-0.5 text-[18px] font-semibold tracking-[-0.02em] text-[#203c30]">
              Provider profile
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close provider profile"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#dce7de] bg-white text-[#51665a] transition hover:bg-[#f2f7f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] cursor-pointer"
          >
            <X size={17} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {/* Provider Identity Header */}
          <div className="border-b border-[#edf1ed] p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <div
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-xl font-bold text-white shadow-sm"
                style={{ backgroundColor: provider.logoBg }}
              >
                {provider.initials}
              </div>
              <div className="min-w-0">
                <h2 className="text-[20px] font-semibold leading-tight tracking-[-0.02em] text-[#203c30]">
                  {provider.name}
                </h2>
                <p className="mt-1 text-[13px] text-[#708077]">
                  {provider.tagline}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {provider.categories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-full bg-[#edf5ef] px-2.5 py-1 text-[10px] font-semibold text-[#41614c]"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Body content */}
          <div className="space-y-6 p-5 sm:p-6">
            {/* About */}
            <div>
              <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#668076]">
                About provider
              </h4>
              <p className="text-[13px] leading-6 text-[#465c4e]">
                {provider.about}
              </p>
            </div>

            <hr className="border-[#edf1ed]" />

            {/* Services Offered */}
            <div>
              <h4 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#668076]">
                Services offered
              </h4>
              <div className="space-y-3">
                {provider.services.map((svc, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 rounded-2xl border border-[#e3ece4] bg-[#f8faf8] p-3.5"
                  >
                    <CheckCircle2
                      size={16}
                      className="mt-0.5 shrink-0 text-[#2f6b4f]"
                    />
                    <div>
                      <p className="text-[13px] font-semibold text-[#203c30]">
                        {svc.title}
                      </p>
                      <p className="mt-0.5 text-[12px] leading-5 text-[#66786e]">
                        {svc.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <hr className="border-[#edf1ed]" />

            {/* Contact Details */}
            <div>
              <h4 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#668076]">
                Contact information
              </h4>
              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#e3ece4] bg-[#f8faf8] p-4 sm:grid-cols-2">
                {/* Email */}
                <div className="flex items-center gap-2.5 text-[12px] text-[#465c4e]">
                  <Mail size={15} className="shrink-0 text-[#2f6b4f]" />
                  <span className="truncate">{provider.contacts.email}</span>
                </div>

                {/* Phone */}
                <div className="flex items-center gap-2.5 text-[12px] text-[#465c4e]">
                  <Phone size={15} className="shrink-0 text-[#2f6b4f]" />
                  <span>{provider.contacts.phone}</span>
                </div>

                {/* WhatsApp */}
                <div className="flex items-center gap-2.5 text-[12px] text-[#465c4e]">
                  <MessageSquare size={15} className="shrink-0 text-[#2f6b4f]" />
                  <span>{provider.contacts.whatsapp}</span>
                </div>

                {/* Facebook / Web */}
                <div className="flex items-center gap-2.5 text-[12px] text-[#465c4e]">
                  <Globe size={15} className="shrink-0 text-[#2f6b4f]" />
                  <span className="truncate">{provider.contacts.facebook}</span>
                </div>

                {/* Location */}
                <div className="flex items-center gap-2.5 text-[12px] text-[#465c4e] sm:col-span-2">
                  <MapPin size={15} className="shrink-0 text-[#2f6b4f]" />
                  <span>{provider.contacts.location}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 justify-end border-t border-[#edf1ed] bg-[#fbfcfb] px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl border border-[#d7e2da] bg-white px-5 text-[12px] font-semibold text-[#355a48] transition hover:bg-[#f0f6f1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] cursor-pointer"
          >
            Close
          </button>
        </div>
      </section>
    </div>
  );
}
