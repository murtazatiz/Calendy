import { Closing, Devices, FaqSection, Privacy, SiteFooter } from "@/components/home/closing-sections";
import { Everyday } from "@/components/home/everyday";
import { Hero } from "@/components/home/hero";
import { HowItWorks } from "@/components/home/how-it-works";
import { OldWay } from "@/components/home/old-way";
import { SiteHeader } from "@/components/home/site-header";
import { ToastProvider } from "@/components/toast";

// The public homepage (D-084): the owner's Framer design for content and look (D-088), brought to
// life with the motion and live demos of the template they liked (D-089).
export default function HomePage() {
  return (
    <ToastProvider>
      <div className="overflow-x-clip">
        <div className="sticky top-[calc(env(safe-area-inset-top,0px)+12px)] z-40 pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))] sm:px-8">
          <SiteHeader />
        </div>
        <main>
          <div className="pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))] sm:px-8">
            <Hero />
          </div>
          <OldWay />
          <HowItWorks />
          <Everyday />
          <Privacy />
          <Devices />
          <FaqSection />
          <Closing />
        </main>
        <SiteFooter />
      </div>
    </ToastProvider>
  );
}
