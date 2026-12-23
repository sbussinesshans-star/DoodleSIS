-- DoodleSIS coordinated bug-fix migration.
-- Additive only: preserves existing staff, enrollment, attendance, and student rows.

-- Staff records need explicit name fields for the staff creation form and directory.
ALTER TABLE public.staff
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS last_name text;

-- Prevent duplicate student/course/term/section assignments while allowing
-- the same student to take the same course in a different section or term.
CREATE UNIQUE INDEX IF NOT EXISTS student_courses_unique_assignment_idx
  ON public.student_courses (
    student_id,
    course_id,
    (COALESCE(term_id, '00000000-0000-0000-0000-000000000000'::uuid)),
    (COALESCE(section, ''))
  );

-- Allow course attendance to be safely saved as one roster batch with upsert.
-- PostgreSQL treats NULL course_id values as distinct, so legacy non-course
-- attendance rows remain compatible.
CREATE UNIQUE INDEX IF NOT EXISTS attendance_student_course_date_unique_idx
  ON public.attendance (student_id, course_id, attendance_date);
