import { BookOpen, CalendarDays, Dumbbell, House, UtensilsCrossed } from 'lucide-react'
import { motion, MotionConfig } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Toaster } from 'sonner'
import { BlockPage } from './features/block/BlockPage.tsx'
import { FirstPage } from './features/block/FirstPage.tsx'
import { CalendarPage } from './features/calendar/CalendarPage.tsx'
import { FoodPage } from './features/food/FoodPage.tsx'
import { PushupPage } from './features/block/PushupPage.tsx'
import { FormPage } from './features/form/FormPage.tsx'
import { GymPage } from './features/gym/GymPage.tsx'
import { Workout } from './features/gym/Workout.tsx'
import { RecoverPage } from './features/recover/RecoverPage.tsx'
import { AccountPage } from './features/settings/AccountPage.tsx'
import { ImportSheet } from './features/settings/ImportSheet.tsx'
import { YouPage } from './features/settings/YouPage.tsx'
import { dueSoon } from './features/study/parts.tsx'
import { StudyPage } from './features/study/StudyPage.tsx'
import { TodayPage } from './features/today/TodayPage.tsx'
import { Welcome } from './features/welcome/Welcome.tsx'
import { useSaveFailed, useStore } from './lib/store.ts'
import { Dock } from './ui/Dock.tsx'
import { go, useRoute, useToday } from './ui/hooks.ts'

const PAGES = {
  today: TodayPage,
  recover: RecoverPage,
  gym: GymPage,
  food: FoodPage,
  study: StudyPage,
  calendar: CalendarPage,
  you: YouPage,
  account: AccountPage,
  block: BlockPage,
}
type Section = keyof typeof PAGES
const isSection = (r: string): r is Section => r in PAGES
const ORDER = Object.keys(PAGES)
/** Reached from Today, with a way back instead of the app bar. */
const ASIDE = new Set<Section>(['recover', 'you', 'account', 'block'])

// A private setup link keeps its data after the #, which browsers never send to a server.
const setup = location.hash.startsWith('#setup=') ? location.hash : ''
if (setup) history.replaceState(null, '', `${location.pathname}#/calendar`)

export function App() {
  const route = useRoute()
  const day = useToday()
  const theme = useStore((s) => s.theme)
  const look = useStore((s) => s.look)
  const tabsOff = useStore((s) => s.tabsOff)
  const due = useStore((s) => dueSoon(s.tasks, day))
  const welcomed = useStore((s) => s.welcomed)
  const failed = useSaveFailed()
  const [incoming, setIncoming] = useState(setup)
  const section: Section = isSection(route) ? route : 'today'
  const [last, setLast] = useState({ section, way: 0 })
  if (last.section !== section) setLast({ section, way: Math.sign(ORDER.indexOf(section) - ORDER.indexOf(last.section)) })

  useEffect(() => {
    const dark = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const on = theme === 'dark' || (theme === 'system' && dark.matches)
      document.documentElement.dataset.theme = on ? 'dark' : 'light'
      document.querySelectorAll('meta[name=theme-color]').forEach((m) => m.setAttribute('content', on ? '#090c0f' : '#efede6'))
    }
    apply()
    dark.addEventListener('change', apply)
    return () => dark.removeEventListener('change', apply)
  }, [theme])

  useEffect(() => {
    const { dataset } = document.documentElement
    dataset.color = look.color
    dataset.text = look.text
    dataset.still = String(look.still)
  }, [look])

  // Ask the browser not to clear this data when space runs low.
  useEffect(() => void navigator.storage?.persist?.().catch(() => {}), [])

  // Each section keeps its own scroll position.
  const scroll = useRef<Record<string, number>>({})
  useEffect(() => {
    const save = () => (scroll.current[route] = window.scrollY)
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [route])
  useLayoutEffect(() => {
    window.scrollTo(0, scroll.current[route] ?? 0)
  }, [route])
  // The welcome screens share an address with Today, which still has to open at the top.
  useLayoutEffect(() => {
    if (welcomed) window.scrollTo(0, 0)
  }, [welcomed])

  const Current = PAGES[section]
  return (
    <MotionConfig reducedMotion={look.still ? 'always' : 'user'}>
      {/* The iPhone clock is white in the installed app, so it always gets slate behind it. */}
      <div aria-hidden className="fixed inset-x-0 top-0 z-[55] h-[env(safe-area-inset-top)] bg-[#090c0f]" />
      <div aria-hidden className="fixed inset-y-0 left-0 z-[55] w-[env(safe-area-inset-left)] bg-[#090c0f]" />
      <div aria-hidden className="fixed inset-y-0 right-0 z-[55] w-[env(safe-area-inset-right)] bg-[#090c0f]" />
      {failed && (
        <p
          role="alert"
          className="fixed sides top-0 z-[60] bg-bad px-5 pt-[calc(env(safe-area-inset-top)+10px)] pb-2.5 text-center text-sub font-semibold text-bg"
        >
          This phone is out of space, so new logs are not being saved. Save a backup in Settings.
        </p>
      )}
      {route === 'first' ? (
        <FirstPage />
      ) : !welcomed && !incoming && route !== 'workout' ? (
        <Welcome />
      ) : route === 'workout' ? (
        <Workout />
      ) : route === 'form' ? (
        <FormPage />
      ) : route === 'pushups' ? (
        <PushupPage />
      ) : (
        <>
          <motion.main
            key={section}
            initial={last.way ? { opacity: 0, x: last.way * 18 } : false}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <Current />
          </motion.main>
          {!ASIDE.has(section) && (
            <Dock
              current={section}
              onPick={(id) => (id === section ? window.scrollTo({ top: 0, behavior: 'smooth' }) : go(id))}
              items={[
                { id: 'today', label: 'Today', icon: House },
                { id: 'gym', label: 'Gym', icon: Dumbbell },
                { id: 'food', label: 'Food', icon: UtensilsCrossed },
                { id: 'study', label: 'Study', icon: BookOpen, badge: due },
                { id: 'calendar', label: 'Calendar', icon: CalendarDays },
              ].filter((x) => !tabsOff.includes(x.id))}
            />
          )}
        </>
      )}
      <ImportSheet open={!!incoming} initial={incoming} onClose={() => setIncoming('')} />
      <Toaster
        position="top-center"
        duration={3500}
        offset={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}
        mobileOffset={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}
        toastOptions={{
          unstyled: true,
          classNames: {
            toast:
              'flex w-full items-center justify-between gap-3 rounded-card bg-sunken py-1.5 pr-1.5 pl-4 text-ink shadow-float min-h-13',
            title: 'text-sub font-semibold',
            actionButton: 'tap min-h-10 rounded-control px-3.5 text-sub font-bold text-rope-ink',
          },
        }}
      />
    </MotionConfig>
  )
}
