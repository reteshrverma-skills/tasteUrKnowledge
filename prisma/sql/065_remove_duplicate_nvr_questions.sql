-- Remove definite duplicate NVR questions (801 rows), keeping the lowest id in
-- each group. Source: NVR_duplicate_check_v2.csv (level 1 Definite duplicate,
-- suggested_action = REMOVE). Not included: REVIEW variants and the answer-key
-- conflict (1267, 1748).
--
-- The only thing in the database that points at a question is a student's
-- answer row in "testTrackerNvr" (31 of them, on 31 of these questions).
-- Most duplicates list their options in a different order, so an answer cannot
-- safely be moved to the kept copy - its letter could become wrong. Those 31
-- answers are removed with the questions; the round they belong to keeps its
-- other answers.
--
-- Both are copied to backup tables first, so anything can be put back. Drop
-- the backups once you are sure (see the end of this file).
--
-- Stops with an error, changing nothing, if any count is not what is expected.
--
-- Run once:  npx prisma db execute --file prisma/sql/065_remove_duplicate_nvr_questions.sql --schema prisma/schema.prisma

BEGIN;

CREATE TEMP TABLE dup_ids (id BIGINT PRIMARY KEY) ON COMMIT DROP;
INSERT INTO dup_ids (id)
SELECT unnest(ARRAY[
    114, 1113, 1603, 1604, 1605, 1650, 1651, 1654, 2390, 2405, 2425, 2427, 2435, 2440, 2457,
    2473, 2475, 2477, 2479, 2499, 2504, 2520, 2583, 2597, 2604, 2607, 2608, 2609, 2619, 2642,
    2643, 2644, 2648, 2649, 2651, 2652, 2653, 2655, 2656, 2657, 2658, 2660, 2665, 2666, 2667,
    2668, 2669, 2670, 2730, 2732, 2733, 2812, 2813, 2814, 2815, 2816, 2817, 2818, 2819, 2820,
    2821, 2822, 2823, 2824, 2825, 2826, 2841, 2913, 3039, 3042, 3109, 3110, 3111, 3112, 3113,
    3114, 3141, 3157, 3187, 3188, 3199, 3226, 3275, 3284, 3287, 3296, 3303, 3304, 3305, 3306,
    3307, 3308, 3309, 3310, 3311, 3313, 3314, 3315, 3316, 3317, 3318, 3319, 3320, 3321, 3322,
    3323, 3324, 3325, 3326, 3327, 3328, 3329, 3330, 3331, 3332, 3333, 3334, 3335, 3336, 3337,
    3338, 3339, 3340, 3341, 3342, 3343, 3344, 3345, 3346, 3347, 3348, 3349, 3350, 3407, 3422,
    3423, 3435, 3437, 3439, 3448, 3449, 3459, 3468, 3477, 3488, 3490, 3499, 3565, 3567, 3572,
    3573, 3574, 3578, 3579, 3584, 3585, 3594, 3596, 3600, 3604, 3605, 3606, 3607, 3608, 3610,
    3611, 3613, 3614, 3615, 3616, 3617, 3618, 3619, 3620, 3621, 3622, 3623, 3624, 3625, 3626,
    3627, 3628, 3629, 3630, 3631, 3632, 3633, 3634, 3635, 3636, 3637, 3638, 3639, 3640, 3641,
    3642, 3643, 3644, 3645, 3646, 3647, 3648, 3649, 3650, 3653, 3654, 3657, 3658, 3659, 3660,
    3661, 3662, 3663, 3664, 3665, 3666, 3667, 3668, 3670, 3671, 3672, 3673, 3674, 3675, 3676,
    3677, 3678, 3679, 3680, 3681, 3682, 3683, 3684, 3685, 3686, 3688, 3689, 3690, 3691, 3692,
    3693, 3694, 3695, 3696, 3697, 3698, 3699, 3700, 3703, 3704, 3705, 3706, 3707, 3708, 3709,
    3710, 3711, 3712, 3713, 3714, 3715, 3716, 3717, 3718, 3719, 3720, 3721, 3722, 3723, 3724,
    3725, 3726, 3727, 3728, 3729, 3730, 3731, 3732, 3733, 3734, 3735, 3736, 3737, 3738, 3739,
    3740, 3741, 3742, 3743, 3744, 3745, 3746, 3747, 3748, 3749, 3750, 3751, 3752, 3753, 3754,
    3755, 3756, 3757, 3758, 3759, 3760, 3761, 3762, 3763, 3764, 3765, 3766, 3767, 3768, 3769,
    3770, 3771, 3772, 3773, 3774, 3775, 3776, 3777, 3778, 3779, 3780, 3781, 3782, 3783, 3784,
    3785, 3786, 3787, 3788, 3789, 3790, 3791, 3792, 3793, 3794, 3795, 3796, 3797, 3798, 3799,
    3800, 3819, 3827, 3830, 3840, 3842, 3845, 3850, 3862, 3865, 3872, 3875, 3878, 3891, 3894,
    3895, 3904, 3905, 3906, 3909, 3910, 3911, 3913, 3914, 3915, 3916, 3917, 3918, 3919, 3920,
    3922, 3923, 3924, 3925, 3926, 3927, 3928, 3929, 3930, 3932, 3933, 3934, 3935, 3936, 3937,
    3938, 3939, 3940, 3941, 3942, 3943, 3944, 3945, 3946, 3947, 3948, 3949, 3950, 4011, 4015,
    4021, 4022, 4026, 4027, 4029, 4030, 4031, 4033, 4037, 4038, 4039, 4041, 4044, 4046, 4048,
    4049, 4050, 4055, 4056, 4057, 4059, 4061, 4062, 4063, 4064, 4066, 4068, 4069, 4070, 4071,
    4072, 4073, 4074, 4075, 4076, 4077, 4078, 4079, 4080, 4081, 4082, 4083, 4084, 4085, 4086,
    4087, 4088, 4089, 4090, 4091, 4092, 4093, 4094, 4095, 4096, 4097, 4098, 4099, 4100, 4116,
    4118, 4121, 4126, 4129, 4130, 4131, 4132, 4133, 4134, 4135, 4137, 4138, 4140, 4141, 4142,
    4143, 4144, 4145, 4146, 4147, 4148, 4149, 4150, 4157, 4162, 4164, 4165, 4173, 4174, 4175,
    4176, 4179, 4180, 4181, 4182, 4183, 4184, 4185, 4186, 4187, 4188, 4190, 4194, 4195, 4197,
    4198, 4199, 4205, 4206, 4207, 4208, 4209, 4211, 4214, 4215, 4217, 4218, 4219, 4220, 4221,
    4222, 4223, 4224, 4225, 4226, 4227, 4228, 4229, 4230, 4231, 4232, 4233, 4234, 4235, 4236,
    4237, 4238, 4239, 4240, 4241, 4242, 4243, 4244, 4245, 4246, 4247, 4248, 4249, 4250, 4258,
    4262, 4268, 4274, 4277, 4287, 4288, 4290, 4300, 4319, 4346, 4349, 4353, 4361, 4362, 4365,
    4366, 4370, 4371, 4372, 4373, 4374, 4375, 4377, 4380, 4381, 4382, 4384, 4387, 4392, 4398,
    4400, 4456, 4484, 4524, 4548, 4580, 4634, 4638, 4642, 4646, 4647, 4659, 4663, 4664, 4665,
    4668, 4669, 4673, 4675, 4678, 4682, 4683, 4685, 4686, 4687, 4690, 4691, 4692, 4693, 4694,
    4695, 4696, 4697, 4698, 4699, 4700, 4708, 4709, 4710, 4711, 4714, 4715, 4716, 4717, 4720,
    4721, 4722, 4723, 4724, 4725, 4738, 4756, 4758, 4763, 4764, 4765, 4766, 4767, 4784, 4791,
    4794, 4797, 4799, 4839, 4845, 4855, 4858, 4868, 4871, 4873, 4875, 4879, 4880, 4886, 4921,
    4922, 4923, 4924, 4925, 4926, 4927, 4928, 4929, 4930, 4931, 4932, 4933, 4934, 4935, 4982,
    4988, 4991, 4992, 4993, 4994, 5055, 5063, 5073, 5078, 5082, 5085, 5091, 5096, 5097, 5105,
    5106, 5107, 5109, 5111, 5113, 5114, 5115, 5124, 5126, 5127, 5128, 5129, 5154, 5183, 5184,
    5187, 5189, 5190, 5217, 5218, 5232, 5238, 5242, 5244, 5248, 5259, 5296, 5297, 5298, 5299,
    5300, 5301, 5302, 5303, 5304, 5305, 5306, 5307, 5308, 5309, 5310, 5368, 5370, 5383, 5421,
    5467, 5470, 5471, 5474, 5475, 5482, 5488, 5490, 5495, 5503, 5504, 5505, 5531, 5591, 5595,
    5613, 5631, 5632, 5671, 5682, 5715, 5742, 5744, 5773, 5799, 5801, 5846, 5857, 5858, 5860,
    5861, 5862, 5864, 5867, 5870, 5872, 5874, 5875, 5876, 5878, 5880, 5901, 5907, 5910, 5918,
    5936, 5962, 5969, 5970, 5991, 5997, 6057, 6060, 6178, 6180, 6205, 6206, 6284, 6293, 6309,
    6314, 6328, 6338, 6485, 6489, 6492
]::bigint[]);

-- 1. Back up the questions and the answers that point at them.
CREATE TABLE public."gsNvrQuestions_dup_backup_20261206" AS
SELECT q.* FROM public."gsNvrQuestions" q WHERE q.id IN (SELECT id FROM dup_ids);

CREATE TABLE public."testTrackerNvr_dup_backup_20261206" AS
SELECT t.* FROM public."testTrackerNvr" t WHERE t."questionId" IN (SELECT id FROM dup_ids);

DO $$
DECLARE
  ids_n INT := (SELECT COUNT(*) FROM dup_ids);
  q_n   INT := (SELECT COUNT(*) FROM public."gsNvrQuestions_dup_backup_20261206");
  t_n   INT := (SELECT COUNT(*) FROM public."testTrackerNvr_dup_backup_20261206");
BEGIN
  RAISE NOTICE 'ids: %, questions backed up: %, answers backed up: %', ids_n, q_n, t_n;
  IF ids_n <> 801 OR q_n <> 801 THEN
    RAISE EXCEPTION 'Expected 801 questions, found % ids and % questions - nothing changed', ids_n, q_n;
  END IF;
END $$;

-- 2. Remove the answers that point at them (the only reference), then the questions.
DELETE FROM public."testTrackerNvr" t
 WHERE t."questionId" IN (SELECT id FROM dup_ids);

DELETE FROM public."gsNvrQuestions" q
 WHERE q.id IN (SELECT id FROM dup_ids);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public."gsNvrQuestions" WHERE id IN (SELECT id FROM dup_ids))
     OR EXISTS (SELECT 1 FROM public."testTrackerNvr" WHERE "questionId" IN (SELECT id FROM dup_ids)) THEN
    RAISE EXCEPTION 'Something was not removed - nothing changed';
  END IF;
END $$;

COMMIT;

-- ---------------------------------------------------------------------------
-- To put everything back (run on its own, only if needed):
--
--   BEGIN;
--   INSERT INTO public."gsNvrQuestions" SELECT * FROM public."gsNvrQuestions_dup_backup_20261206";
--   INSERT INTO public."testTrackerNvr" SELECT * FROM public."testTrackerNvr_dup_backup_20261206";
--   COMMIT;
--
-- Once you are sure, free the space the backups hold:
--
--   DROP TABLE public."gsNvrQuestions_dup_backup_20261206";
--   DROP TABLE public."testTrackerNvr_dup_backup_20261206";
-- ---------------------------------------------------------------------------
