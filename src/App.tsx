import { createHashRouter, RouterProvider } from 'react-router'
import { Layout } from './components/Layout'
import { RouteError } from './components/RouteError'
import { Anchors } from './pages/Anchors'
import { Dashboard } from './pages/Dashboard'
import { History } from './pages/History'
import { Onboarding } from './pages/Onboarding'
import { Plan } from './pages/Plan'
import { PlanBuilder } from './pages/PlanBuilder'
import { SessionDetail } from './pages/SessionDetail'
import { Settings } from './pages/Settings'
import { Start } from './pages/Start'
import { Workout } from './pages/Workout'

// Hash routes (#/plan) so GitHub Pages never 404s on a page refresh.
const router = createHashRouter([
  { path: 'onboarding', element: <Onboarding />, errorElement: <RouteError /> },
  {
    // Sends the user to onboarding until a profile is saved.
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Dashboard /> },
      // After onboarding: generate a plan or build your own.
      { path: 'start', element: <Start /> },
      { path: 'anchors', element: <Anchors /> },
      { path: 'plan', element: <Plan /> },
      // ?from=active edits (or customises) the active plan instead of starting blank.
      { path: 'plan/build', element: <PlanBuilder /> },
      // Without a day index it resumes the unfinished session.
      { path: 'workout/:dayIndex?', element: <Workout /> },
      { path: 'history', element: <History /> },
      { path: 'history/:id', element: <SessionDetail /> },
      { path: 'settings', element: <Settings /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
