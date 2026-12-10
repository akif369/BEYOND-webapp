BEGIN;

INSERT INTO organizations (id, name, slug)
VALUES ('10000000-0000-4000-8000-000000000001', 'Beyond Development Gym', 'beyond-development')
ON CONFLICT (id) DO NOTHING;

INSERT INTO branches (id, organization_id, name, is_main_branch)
VALUES ('10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Main Branch', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO members (id, organization_id, branch_id, first_name, last_name, phone, join_date)
SELECT '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000002', 'Ravi', 'Sharma', '+919876500011', current_date
WHERE NOT EXISTS (SELECT 1 FROM members WHERE id = '10000000-0000-4000-8000-000000000003')
ON CONFLICT (id) DO NOTHING;

INSERT INTO member_memberships (id, organization_id, branch_id, member_id, plan_name, status, start_at, expires_at, timezone)
VALUES ('10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003',
  'Development Membership', 'ACTIVE', now() - interval '2 days', now() + interval '90 days', 'Asia/Kolkata')
ON CONFLICT (id) DO NOTHING;

INSERT INTO attendance_logs (id, organization_id, branch_id, member_id, member_name, check_in_at, check_out_at)
VALUES ('10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003',
  'Ravi Sharma', now() - interval '1 day 1 hour', now() - interval '1 day')
ON CONFLICT (id) DO NOTHING;

INSERT INTO workout_templates (id, organization_id, name, description)
VALUES ('10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001',
  'Full-body strength', 'A beginner session assigned by the development gym.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO exercises (id, organization_id, name, muscle_group, equipment, instructions)
VALUES ('10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001',
  'Goblet squat', 'Legs', 'Dumbbell', 'Hold the dumbbell close to your chest and squat with control.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO workout_template_exercises (id, template_id, exercise_id, sets, reps, rest_seconds, order_index)
VALUES ('10000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000006',
  '10000000-0000-4000-8000-000000000007', 3, '10', 60, 0)
ON CONFLICT (id) DO NOTHING;

INSERT INTO workout_assignments (id, template_id, member_id)
VALUES ('10000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000006',
  '10000000-0000-4000-8000-000000000003')
ON CONFLICT (id) DO NOTHING;

COMMIT;
