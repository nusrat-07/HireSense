
import Hero from '../components/Hero'

import {
  Showcase,
  GlobalSection,
  HiringPlans,
  ReachSection,
  DarkCTA,
  SiteFooter,
} from '../components/MarketingSections'

export default function Home() {
  return (
    <>
      <Hero />

      <Showcase />

      <HiringPlans />

      <GlobalSection />

      <ReachSection />

      <DarkCTA />

      <SiteFooter />
    </>
  )
}
