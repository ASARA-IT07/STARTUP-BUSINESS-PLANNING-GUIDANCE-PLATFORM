"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, MapPin } from "lucide-react";
import ProviderProfileModal from "@/components/marketing/ProviderProfileModal";
import { SERVICE_PROVIDERS } from "@/data/marketingData";
import { fetchServiceProviders } from "@/lib/marketingApi";
import { recommendServiceProviders } from "@/lib/providerRecommendations";
import type { ServiceProvider } from "@/types/marketing";

interface RecommendedServiceProvidersProps {
  location: string;
  selectedProblems: string[];
  selectedPlatforms: string[];
  onBrowseProviders: () => void;
}

export default function RecommendedServiceProviders({
  location,
  selectedProblems,
  selectedPlatforms,
  onBrowseProviders,
}: RecommendedServiceProvidersProps) {
  const [activeProvider, setActiveProvider] = useState<ServiceProvider | null>(null);
  const [availableProviders, setAvailableProviders] = useState(SERVICE_PROVIDERS);

  useEffect(() => {
    let active = true;
    void fetchServiceProviders({}).then((result) => {
      if (active && result?.providers.length) {
        setAvailableProviders(result.providers);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const providers = useMemo(
    () =>
      recommendServiceProviders(availableProviders, {
        location,
        selectedProblems,
        selectedPlatforms,
      }),
    [availableProviders, location, selectedProblems, selectedPlatforms]
  );

  return (
    <>
      <section className="flex h-full min-w-0 flex-col overflow-hidden rounded-[24px] border border-[#dfe9e1] bg-white shadow-[0_10px_30px_rgba(31,66,46,0.045)]">
        <header className="flex items-center justify-between gap-3 border-b border-[#edf1ed] bg-[linear-gradient(110deg,#f8fbf8_0%,#ffffff_72%)] px-5 py-5 sm:px-6">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#668076]">LOCAL SUPPORT</p>
            <h2 className="mt-1 text-[19px] font-semibold tracking-[-0.025em] text-[#203b2f]">Recommended service providers</h2>
            <p className="mt-1 text-[11px] text-[#77867c]">Matched to your audience location, needs, and preferred channels.</p>
          </div>
          <span className="shrink-0 rounded-full bg-[#edf5ef] px-2.5 py-1 text-[10px] font-semibold text-[#4e7558]">{providers.length} picks</span>
        </header>

        <div className="flex-1 divide-y divide-[#edf1ed] px-4 sm:px-5">
          {providers.map((provider) => (
            <article key={provider.id} className="flex min-w-0 items-center gap-3 py-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[12px] font-bold text-white" style={{ backgroundColor: provider.logoBg }} aria-hidden="true">
                {provider.initials}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-[13px] font-semibold text-[#304a39]">{provider.name}</h3>
                <p className="mt-0.5 truncate text-[11px] text-[#77867c]">{provider.tagline}</p>
                <p className="mt-1 flex items-center gap-1 truncate text-[10px] text-[#8a978e]"><MapPin size={11} className="shrink-0" />{provider.contacts.location}</p>
              </div>
              <button type="button" onClick={() => setActiveProvider(provider)} className="h-8 shrink-0 rounded-lg border border-[#d5e2d8] bg-white px-3 text-[11px] font-semibold text-[#355a48] transition hover:bg-[#f1f7f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f]">
                View
              </button>
            </article>
          ))}
        </div>

        <footer className="border-t border-[#edf1ed] bg-[#fbfcfb] p-4">
          <button type="button" onClick={onBrowseProviders} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#2f6b4f] px-4 text-[12px] font-semibold text-white transition hover:bg-[#24563f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] focus-visible:ring-offset-2">
            Browse providers <ArrowRight size={14} />
          </button>
        </footer>
      </section>
      <ProviderProfileModal provider={activeProvider} onClose={() => setActiveProvider(null)} />
    </>
  );
}
