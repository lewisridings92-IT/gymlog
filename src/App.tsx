import { createHashRouter, RouterProvider } from 'react-router'
import { CustomExerciseSync } from './components/CustomExerciseSync'
import { Layout } from './components/Layout'
import { RouteError } from './components/RouteError'
import { Dashboard } from './pages/Dashboard'
import { Plan } from './pages/Plan'
import { Workout } from './pages/Workout'

// Home, Plan and the workout logger load with the app. Other screens load the
// first time they are opened (the service worker still caches them all for
// offline use), which keeps the first download small.
const router = createHashRouter([
  {
    path: 'onboarding',
    lazy: async () => ({ Component: (await import('./pages/Onboarding')).Onboarding }),
    errorElement: <RouteError />,
  },
  {
    // Sends the user to onboarding until a profile is saved.
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Dashboard /> },
      // After onboarding: generate a plan or build your own.
      { path: 'start', lazy: async () => ({ Component: (await import('./pages/Start')).Start }) },
      { path: 'anchors', lazy: async () => ({ Component: (await import('./pages/Anchors')).Anchors }) },
      { path: 'plan', element: <Plan /> },
      // ?from=active edits (or customises) the active plan instead of starting blank.
      { path: 'plan/build', lazy: async () => ({ Component: (await import('./pages/PlanBuilder')).PlanBuilder }) },
      // Without a day index it resumes the unfinished session.
      { path: 'workout/:dayIndex?', element: <Workout /> },
      // Log or time cardio; ?activity=, ?for=<day> (a finisher) and ?mode=log preset it.
      { path: 'cardio', lazy: async () => ({ Component: (await import('./pages/CardioLog')).CardioLog }) },
      { path: 'cardio/import', lazy: async () => ({ Component: (await import('./pages/CardioImport')).CardioImport }) },
      { path: 'cardio/live', lazy: async () => ({ Component: (await import('./pages/CardioLive')).CardioLive }) },
      { path: 'cardio/:id', lazy: async () => ({ Component: (await import('./pages/CardioDetail')).CardioDetail }) },
      { path: 'history', lazy: async () => ({ Component: (await import('./pages/History')).History }) },
      { path: 'history/:id', lazy: async () => ({ Component: (await import('./pages/SessionDetail')).SessionDetail }) },
      { path: 'settings', lazy: async () => ({ Component: (await import('./pages/Settings')).Settings }) },
    ],
  },
])

// Hash routes (#/plan) so GitHub Pages never 404s on a page refresh.
export default function App() {
  return (
    <CustomExerciseSync>
      <RouterProvider router={router} />
    </CustomExerciseSync>
  )
}
