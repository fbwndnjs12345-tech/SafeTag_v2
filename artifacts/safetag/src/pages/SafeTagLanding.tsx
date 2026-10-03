import '../landing/landing.css'
import { Header, Footer } from '../landing/components/Chrome'
import { FinalCta, FaqSection, HowItWorks, TrustSection } from '../landing/components/StaticSections'
import { StoryStage } from '../landing/components/StoryStage'
import { HeroIntro } from '../landing/components/HeroIntro'
import { type Locale } from '../landing/content/landing-copy'
import { InteractiveDemo } from '../landing/components/InteractiveDemo'

export default function SafeTagLanding({ locale, setLocale, reducedMotion }: { locale: Locale; setLocale: (next: Locale) => void; reducedMotion: boolean }) {
  return <div className="st-app" id="top">
    <Header locale={locale} setLocale={setLocale} />
    <main>
      <HeroIntro locale={locale} />
      <StoryStage locale={locale} reducedMotion={reducedMotion} />
      <InteractiveDemo locale={locale} />
      <HowItWorks locale={locale} />
      <TrustSection locale={locale} />
      <FaqSection locale={locale} />
      <FinalCta locale={locale} />
    </main>
    <Footer locale={locale} />
  </div>
}
