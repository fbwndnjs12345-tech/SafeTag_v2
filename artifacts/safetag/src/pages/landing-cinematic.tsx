import { useLanguage } from "@/lib/language"
import { usePrefersReducedMotion } from "../landing/hooks/useLandingHooks"
import SafeTagLanding from "./SafeTagLanding"

export default function LandingCinematic() {
  const { language, setLanguage } = useLanguage()
  const reducedMotion = usePrefersReducedMotion()
  return (
    <SafeTagLanding
      locale={language}
      setLocale={(next) => void setLanguage(next)}
      reducedMotion={reducedMotion}
    />
  )
}
