-- Expand the ranks table beyond the original eight job levels.
-- Existing rank IDs, member assignments, and unique-level constraints remain unchanged.
ALTER TABLE public.ranks DROP CONSTRAINT IF EXISTS ranks_job_level_check;
ALTER TABLE public.ranks ADD CONSTRAINT ranks_job_level_check CHECK (job_level >= 1);
