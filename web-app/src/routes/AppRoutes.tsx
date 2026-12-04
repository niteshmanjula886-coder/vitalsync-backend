import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { StatCardSkeleton, TableSkeleton } from '../components/ui';
import { MainLayout } from '../layouts/MainLayout';
import { ProtectedRoute } from './ProtectedRoute';

// Auth & Onboarding (lazy chunks)
const OnboardingPage = lazy(() =>
  import('../pages/auth/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const LoginPage = lazy(() =>
  import('../pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const SignUpPage = lazy(() =>
  import('../pages/auth/SignUpPage').then((m) => ({ default: m.SignUpPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('../pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ProfileSetupPage = lazy(() =>
  import('../pages/auth/ProfileSetupPage').then((m) => ({ default: m.ProfileSetupPage }))
);
const WelcomePage = lazy(() =>
  import('../pages/auth/WelcomePage').then((m) => ({ default: m.WelcomePage }))
);

// Dashboards
const DashboardHomePage = lazy(() =>
  import('../pages/DashboardHomePage').then((m) => ({ default: m.DashboardHomePage }))
);
const DesignSystemPage = lazy(() =>
  import('../pages/DesignSystemPage').then((m) => ({ default: m.DesignSystemPage }))
);
const VitalsDashboardPage = lazy(() =>
  import('../pages/dashboards/VitalsDashboardPage').then((m) => ({ default: m.VitalsDashboardPage }))
);
const AiDashboardPage = lazy(() =>
  import('../pages/dashboards/AiDashboardPage').then((m) => ({ default: m.AiDashboardPage }))
);
const GymDashboardPage = lazy(() =>
  import('../pages/dashboards/GymDashboardPage').then((m) => ({ default: m.GymDashboardPage }))
);
const NutritionDashboardPage = lazy(() =>
  import('../pages/dashboards/NutritionDashboardPage').then((m) => ({ default: m.NutritionDashboardPage }))
);
const ProfileHubDashboardPage = lazy(() =>
  import('../pages/dashboards/ProfileHubDashboardPage').then((m) => ({ default: m.ProfileHubDashboardPage }))
);

// Module 1: Vitals, Sleep, Hydration & Devices
const HeartRateDetailPage = lazy(() =>
  import('../pages/vitals/HeartRateDetailPage').then((m) => ({ default: m.HeartRateDetailPage }))
);
const BloodPressureDetailPage = lazy(() =>
  import('../pages/vitals/BloodPressureDetailPage').then((m) => ({ default: m.BloodPressureDetailPage }))
);
const Spo2DetailPage = lazy(() =>
  import('../pages/vitals/Spo2DetailPage').then((m) => ({ default: m.Spo2DetailPage }))
);
const BmiDetailPage = lazy(() =>
  import('../pages/vitals/BmiDetailPage').then((m) => ({ default: m.BmiDetailPage }))
);
const StepCountDetailPage = lazy(() =>
  import('../pages/vitals/StepCountDetailPage').then((m) => ({ default: m.StepCountDetailPage }))
);
const SleepDetailPage = lazy(() =>
  import('../pages/vitals/SleepDetailPage').then((m) => ({ default: m.SleepDetailPage }))
);
const HydrationDetailPage = lazy(() =>
  import('../pages/vitals/HydrationDetailPage').then((m) => ({ default: m.HydrationDetailPage }))
);
const ConnectedDevicesPage = lazy(() =>
  import('../pages/vitals/ConnectedDevicesPage').then((m) => ({ default: m.ConnectedDevicesPage }))
);

// Module 2: Outdoor Activity & OpenStreetMap (Leaflet)
const StartActivityPage = lazy(() =>
  import('../pages/activity/StartActivityPage').then((m) => ({ default: m.StartActivityPage }))
);
const LiveActivityTrackerPage = lazy(() =>
  import('../pages/activity/LiveActivityTrackerPage').then((m) => ({ default: m.LiveActivityTrackerPage }))
);
const ActivityHistoryPage = lazy(() =>
  import('../pages/activity/ActivityHistoryPage').then((m) => ({ default: m.ActivityHistoryPage }))
);

// Module 3: Gym & IFCT/USDA Nutrition
const GymSplitsPage = lazy(() =>
  import('../pages/gym/GymSplitsPage').then((m) => ({ default: m.GymSplitsPage }))
);
const ExerciseLibraryPage = lazy(() =>
  import('../pages/gym/ExerciseLibraryPage').then((m) => ({ default: m.ExerciseLibraryPage }))
);
const ActiveWorkoutPage = lazy(() =>
  import('../pages/gym/ActiveWorkoutPage').then((m) => ({ default: m.ActiveWorkoutPage }))
);
const WorkoutHistoryPage = lazy(() =>
  import('../pages/gym/WorkoutHistoryPage').then((m) => ({ default: m.WorkoutHistoryPage }))
);
const GymNutritionPage = lazy(() =>
  import('../pages/gym/GymNutritionPage').then((m) => ({ default: m.GymNutritionPage }))
);
const FitnessProgressPage = lazy(() =>
  import('../pages/gym/FitnessProgressPage').then((m) => ({ default: m.FitnessProgressPage }))
);
const FoodSearchPage = lazy(() =>
  import('../pages/nutrition/FoodSearchPage').then((m) => ({ default: m.FoodSearchPage }))
);
const FoodDetailPage = lazy(() =>
  import('../pages/nutrition/FoodDetailPage').then((m) => ({ default: m.FoodDetailPage }))
);
const MealHistoryPage = lazy(() =>
  import('../pages/nutrition/MealHistoryPage').then((m) => ({ default: m.MealHistoryPage }))
);
const NutritionGoalsPage = lazy(() =>
  import('../pages/nutrition/NutritionGoalsPage').then((m) => ({ default: m.NutritionGoalsPage }))
);

// Module 4: AI Chat & Reports
const AiChatPage = lazy(() =>
  import('../pages/ai/AiChatPage').then((m) => ({ default: m.AiChatPage }))
);
const WeeklyReportPage = lazy(() =>
  import('../pages/ai/WeeklyReportPage').then((m) => ({ default: m.WeeklyReportPage }))
);

// Module 5: Profile & Settings
const PersonalInfoPage = lazy(() =>
  import('../pages/profile/PersonalInfoPage').then((m) => ({ default: m.PersonalInfoPage }))
);
const HealthGoalsPage = lazy(() =>
  import('../pages/profile/HealthGoalsPage').then((m) => ({ default: m.HealthGoalsPage }))
);
const RemindersPage = lazy(() =>
  import('../pages/profile/RemindersPage').then((m) => ({ default: m.RemindersPage }))
);
const NotificationsCenterPage = lazy(() =>
  import('../pages/profile/NotificationsCenterPage').then((m) => ({ default: m.NotificationsCenterPage }))
);
const PrivacySecurityPage = lazy(() =>
  import('../pages/profile/PrivacySecurityPage').then((m) => ({ default: m.PrivacySecurityPage }))
);
const AppSettingsPage = lazy(() =>
  import('../pages/profile/AppSettingsPage').then((m) => ({ default: m.AppSettingsPage }))
);
const HealthPermissionsPage = lazy(() =>
  import('../pages/profile/HealthPermissionsPage').then((m) => ({ default: m.HealthPermissionsPage }))
);
const DataManagementPage = lazy(() =>
  import('../pages/profile/DataManagementPage').then((m) => ({ default: m.DataManagementPage }))
);
const HelpSupportPage = lazy(() =>
  import('../pages/profile/HelpSupportPage').then((m) => ({ default: m.HelpSupportPage }))
);
const AboutVitalSyncPage = lazy(() =>
  import('../pages/profile/AboutVitalSyncPage').then((m) => ({ default: m.AboutVitalSyncPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="p-4 sm:p-6 space-y-5 animate-vs-fade" aria-busy="true" aria-label="Loading view">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCardSkeleton />
        <StatCardSkeleton />
        <StatCardSkeleton />
        <StatCardSkeleton />
      </div>
      <TableSkeleton rows={4} />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        {/* Public / Authentication Routes */}
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />

        {/* Authenticated User Routes (Single Consumer Member Role) */}
        <Route element={<ProtectedRoute />}>
          <Route path="/profile-setup" element={<ProfileSetupPage />} />
          <Route path="/welcome" element={<WelcomePage />} />

          <Route element={<MainLayout />}>
            <Route path="/" element={<DashboardHomePage />} />
            <Route path="/design-system" element={<DesignSystemPage />} />

            {/* Vitals, Sleep, Hydration & Devices */}
            <Route path="/vitals" element={<VitalsDashboardPage />} />
            <Route path="/vitals/heart-rate" element={<HeartRateDetailPage />} />
            <Route path="/vitals/blood-pressure" element={<BloodPressureDetailPage />} />
            <Route path="/vitals/spo2" element={<Spo2DetailPage />} />
            <Route path="/vitals/bmi" element={<BmiDetailPage />} />
            <Route path="/vitals/steps" element={<StepCountDetailPage />} />
            <Route path="/vitals/sleep" element={<SleepDetailPage />} />
            <Route path="/vitals/hydration" element={<HydrationDetailPage />} />
            <Route path="/vitals/devices" element={<ConnectedDevicesPage />} />

            {/* Outdoor Activity & OSM Maps */}
            <Route path="/activity/start" element={<StartActivityPage />} />
            <Route path="/activity/track/:type" element={<LiveActivityTrackerPage />} />
            <Route path="/activity/history" element={<ActivityHistoryPage />} />

            {/* Gym Mode & IFCT/USDA Nutrition */}
            <Route path="/gym" element={<GymDashboardPage />} />
            <Route path="/gym/splits" element={<GymSplitsPage />} />
            <Route path="/gym/exercises" element={<ExerciseLibraryPage />} />
            <Route path="/gym/active-workout" element={<ActiveWorkoutPage />} />
            <Route path="/gym/history" element={<WorkoutHistoryPage />} />
            <Route path="/gym/nutrition" element={<GymNutritionPage />} />
            <Route path="/gym/progress" element={<FitnessProgressPage />} />

            <Route path="/nutrition" element={<NutritionDashboardPage />} />
            <Route path="/nutrition/search" element={<FoodSearchPage />} />
            <Route path="/nutrition/foods/:id" element={<FoodDetailPage />} />
            <Route path="/nutrition/history" element={<MealHistoryPage />} />
            <Route path="/nutrition/goals" element={<NutritionGoalsPage />} />

            {/* AI Health Assistant & Reports */}
            <Route path="/ai" element={<AiDashboardPage />} />
            <Route path="/ai/chat" element={<AiChatPage />} />
            <Route path="/reports/weekly" element={<WeeklyReportPage />} />

            {/* Profile, Reminders, Privacy & Settings */}
            <Route path="/profile" element={<ProfileHubDashboardPage />} />
            <Route path="/profile/personal-info" element={<PersonalInfoPage />} />
            <Route path="/profile/health-goals" element={<HealthGoalsPage />} />
            <Route path="/profile/reminders" element={<RemindersPage />} />
            <Route path="/profile/notifications" element={<NotificationsCenterPage />} />
            <Route path="/profile/privacy" element={<PrivacySecurityPage />} />
            <Route path="/profile/settings" element={<AppSettingsPage />} />
            <Route path="/profile/permissions" element={<HealthPermissionsPage />} />
            <Route path="/profile/data-management" element={<DataManagementPage />} />
            <Route path="/profile/support" element={<HelpSupportPage />} />
            <Route path="/profile/about" element={<AboutVitalSyncPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
