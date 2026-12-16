# VitalSync — Database Inventory

- **Production/Dev Schema**: `vitalsync` (38 tables)
- **Isolated Test Schema**: `vitalsync_test` (38 cloned tables, synthetic QA records only)
- **Key Tables**:
  - `users`, `user_profiles`, `user_health_goals`, `login_sessions`, `password_resets`
  - `vitals_logs`, `vitals_readings`
  - `hydration_logs`, `hydration_goals`, `steps_logs`, `sleep_records`, `sleep_logs`, `sleep_goals`
  - `activity_sessions`, `activity_goals`
  - `gym_workouts`, `gym_workout_sets`, `gym_nutrition_logs`, `exercises`, `workouts`, `workout_sessions`, `food_items`, `meal_entries`, `nutrition_goals`
  - `ai_chat_sessions`, `ai_chat_messages`, `ai_daily_insights`, `ai_knowledge_base`
  - `weekly_health_reports`, `connected_devices`, `user_devices`, `user_app_settings`, `health_permissions`, `notifications`, `reminders`, `support_tickets`
