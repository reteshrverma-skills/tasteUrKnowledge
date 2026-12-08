-- Prefix the Grammar School-only tables with "gs", like the question banks
-- (gsMathsQuestions, gsVRQuestions, gsNvrQuestions, gsEnglishComp). Their
-- indexes, constraints and id sequences are renamed to match. Data, columns
-- and keys are untouched: this only changes names.
--
--   testTracker*  (Maths, VR, NVR, English; main + detail) -> gsTestTracker*
--   studentFocus                                           -> gsStudentFocus
--   mockTestGs, mockTestGsSection/Comp/Question            -> gsMockTest, gsMockTestSection/Comp/Question
--   mockTestAttempt/SectionAttempt/Results/FinalResult/Access -> gsMockTest...
--
-- The app reads these tables by name, so deploy the matching code (schema.prisma
-- @@map and the raw SQL in src) at the same time, and run `npx prisma generate`.
-- Between running this and deploying, the running app cannot find the tables.
--
-- All in one transaction: if anything fails, nothing is renamed.
-- Stops at the start if it has already been run.
--
-- Run once:  npx prisma db execute --file prisma/sql/070_gs_prefix_grammar_tables.sql --schema prisma/schema.prisma

BEGIN;

DO $$
BEGIN
  IF to_regclass('public."gsTestTrackerMath"') IS NOT NULL THEN
    RAISE EXCEPTION 'Already renamed - nothing changed';
  END IF;
END $$;

-- 1. Indexes (renaming a primary-key or unique index renames its constraint too).
ALTER INDEX public."mockTestAccess_pkey" RENAME TO "gsMockTestAccess_pkey";
ALTER INDEX public."mockTestAccess_studentId_idx" RENAME TO "gsMockTestAccess_studentId_idx";
ALTER INDEX public."mockTestAccess_testId_studentId_key" RENAME TO "gsMockTestAccess_testId_studentId_key";
ALTER INDEX public."mockTestAttempt_pkey" RENAME TO "gsMockTestAttempt_pkey";
ALTER INDEX public."mockTestAttempt_studentId_startedAt_idx" RENAME TO "gsMockTestAttempt_studentId_startedAt_idx";
ALTER INDEX public."mockTestAttempt_testId_studentId_setNo_key" RENAME TO "gsMockTestAttempt_testId_studentId_setNo_key";
ALTER INDEX public."mockTestFinalResult_pkey" RENAME TO "gsMockTestFinalResult_pkey";
ALTER INDEX public."mockTestFinalResult_testId_studentId_key" RENAME TO "gsMockTestFinalResult_testId_studentId_key";
ALTER INDEX public."mockTestGs_pkey" RENAME TO "gsMockTest_pkey";
ALTER INDEX public."mockTestGs_programme_approved_testDate_idx" RENAME TO "gsMockTest_programme_approved_testDate_idx";
ALTER INDEX public."mockTestGsComp_id_testId_setNo_key" RENAME TO "gsMockTestComp_id_testId_setNo_key";
ALTER INDEX public."mockTestGsComp_pkey" RENAME TO "gsMockTestComp_pkey";
ALTER INDEX public."mockTestGsComp_testId_setNo_key" RENAME TO "gsMockTestComp_testId_setNo_key";
ALTER INDEX public."mockTestGsQuestion_compId_idx" RENAME TO "gsMockTestQuestion_compId_idx";
ALTER INDEX public."mockTestGsQuestion_pkey" RENAME TO "gsMockTestQuestion_pkey";
ALTER INDEX public."mockTestGsQuestion_testId_setNo_subject_questionOrder_key" RENAME TO "gsMockTestQuestion_testId_setNo_subject_questionOrder_key";
ALTER INDEX public."mockTestGsSection_pkey" RENAME TO "gsMockTestSection_pkey";
ALTER INDEX public."mockTestGsSection_testId_setNo_sectionOrder_key" RENAME TO "gsMockTestSection_testId_setNo_sectionOrder_key";
ALTER INDEX public."mockTestGsSection_testId_setNo_subject_part_key" RENAME TO "gsMockTestSection_testId_setNo_subject_part_key";
ALTER INDEX public."mockTestResults_pkey" RENAME TO "gsMockTestResults_pkey";
ALTER INDEX public."mockTestResults_sectionAttemptId_questionId_key" RENAME TO "gsMockTestResults_sectionAttemptId_questionId_key";
ALTER INDEX public."mockTestResults_studentId_questionId_idx" RENAME TO "gsMockTestResults_studentId_questionId_idx";
ALTER INDEX public."mockTestSectionAttempt_attemptId_sectionId_key" RENAME TO "gsMockTestSectionAttempt_attemptId_sectionId_key";
ALTER INDEX public."mockTestSectionAttempt_pkey" RENAME TO "gsMockTestSectionAttempt_pkey";
ALTER INDEX public."studentFocus_pkey" RENAME TO "gsStudentFocus_pkey";
ALTER INDEX public."studentFocus_studentId_clearedAt_idx" RENAME TO "gsStudentFocus_studentId_clearedAt_idx";
ALTER INDEX public."testTrackerEnglish_pkey" RENAME TO "gsTestTrackerEnglish_pkey";
ALTER INDEX public."testTrackerEnglish_studentId_questionId_idx" RENAME TO "gsTestTrackerEnglish_studentId_questionId_idx";
ALTER INDEX public."testTrackerEnglish_testId_idx" RENAME TO "gsTestTrackerEnglish_testId_idx";
ALTER INDEX public."testTrackerEnglishMain_legacyAttemptId_key" RENAME TO "gsTestTrackerEnglishMain_legacyAttemptId_key";
ALTER INDEX public."testTrackerEnglishMain_pkey" RENAME TO "gsTestTrackerEnglishMain_pkey";
ALTER INDEX public."testTrackerEnglishMain_studentId_testStartTime_idx" RENAME TO "gsTestTrackerEnglishMain_studentId_testStartTime_idx";
ALTER INDEX public."testTrackerEnglishMain_student_round_idx" RENAME TO "gsTestTrackerEnglishMain_student_round_idx";
ALTER INDEX public."testTrackerMath_flaggedUnclear_idx" RENAME TO "gsTestTrackerMath_flaggedUnclear_idx";
ALTER INDEX public."testTrackerMath_pkey" RENAME TO "gsTestTrackerMath_pkey";
ALTER INDEX public."testTrackerMath_studentId_questionId_idx" RENAME TO "gsTestTrackerMath_studentId_questionId_idx";
ALTER INDEX public."testTrackerMath_testId_idx" RENAME TO "gsTestTrackerMath_testId_idx";
ALTER INDEX public."testTrackerMathMain_pkey" RENAME TO "gsTestTrackerMathMain_pkey";
ALTER INDEX public."testTrackerMathMain_studentId_testStartTime_idx" RENAME TO "gsTestTrackerMathMain_studentId_testStartTime_idx";
ALTER INDEX public."testTrackerMathMain_student_round_idx" RENAME TO "gsTestTrackerMathMain_student_round_idx";
ALTER INDEX public."testTrackerNvr_flaggedUnclear_idx" RENAME TO "gsTestTrackerNvr_flaggedUnclear_idx";
ALTER INDEX public."testTrackerNvr_pkey" RENAME TO "gsTestTrackerNvr_pkey";
ALTER INDEX public."testTrackerNvr_studentId_questionId_idx" RENAME TO "gsTestTrackerNvr_studentId_questionId_idx";
ALTER INDEX public."testTrackerNvr_testId_idx" RENAME TO "gsTestTrackerNvr_testId_idx";
ALTER INDEX public."testTrackerNvrMain_pkey" RENAME TO "gsTestTrackerNvrMain_pkey";
ALTER INDEX public."testTrackerNvrMain_studentId_testStartTime_idx" RENAME TO "gsTestTrackerNvrMain_studentId_testStartTime_idx";
ALTER INDEX public."testTrackerNvrMain_student_round_idx" RENAME TO "gsTestTrackerNvrMain_student_round_idx";
ALTER INDEX public."idx_testTrackerVR_questionId" RENAME TO "idx_gsTestTrackerVR_questionId";
ALTER INDEX public."idx_testTrackerVR_studentId" RENAME TO "idx_gsTestTrackerVR_studentId";
ALTER INDEX public."idx_testTrackerVR_testId" RENAME TO "idx_gsTestTrackerVR_testId";
ALTER INDEX public."pk_testTrackerVR" RENAME TO "pk_gsTestTrackerVR";
ALTER INDEX public."testTrackerVR_flaggedUnclear_idx" RENAME TO "gsTestTrackerVR_flaggedUnclear_idx";
ALTER INDEX public."idx_testTrackerVRMain_studentId" RENAME TO "idx_gsTestTrackerVRMain_studentId";
ALTER INDEX public."pk_testTrackerVRMain" RENAME TO "pk_gsTestTrackerVRMain";

-- 2. Foreign-key, check and not-null constraints.
ALTER TABLE public."mockTestAccess" RENAME CONSTRAINT "mockTestAccess_grantedAt_not_null" TO "gsMockTestAccess_grantedAt_not_null";
ALTER TABLE public."mockTestAccess" RENAME CONSTRAINT "mockTestAccess_grantedBy_fkey" TO "gsMockTestAccess_grantedBy_fkey";
ALTER TABLE public."mockTestAccess" RENAME CONSTRAINT "mockTestAccess_id_not_null" TO "gsMockTestAccess_id_not_null";
ALTER TABLE public."mockTestAccess" RENAME CONSTRAINT "mockTestAccess_revokedBy_fkey" TO "gsMockTestAccess_revokedBy_fkey";
ALTER TABLE public."mockTestAccess" RENAME CONSTRAINT "mockTestAccess_studentId_fkey" TO "gsMockTestAccess_studentId_fkey";
ALTER TABLE public."mockTestAccess" RENAME CONSTRAINT "mockTestAccess_studentId_not_null" TO "gsMockTestAccess_studentId_not_null";
ALTER TABLE public."mockTestAccess" RENAME CONSTRAINT "mockTestAccess_testId_fkey" TO "gsMockTestAccess_testId_fkey";
ALTER TABLE public."mockTestAccess" RENAME CONSTRAINT "mockTestAccess_testId_not_null" TO "gsMockTestAccess_testId_not_null";
ALTER TABLE public."mockTestAttempt" RENAME CONSTRAINT "mockTestAttempt_id_not_null" TO "gsMockTestAttempt_id_not_null";
ALTER TABLE public."mockTestAttempt" RENAME CONSTRAINT "mockTestAttempt_marks_check" TO "gsMockTestAttempt_marks_check";
ALTER TABLE public."mockTestAttempt" RENAME CONSTRAINT "mockTestAttempt_reason_check" TO "gsMockTestAttempt_reason_check";
ALTER TABLE public."mockTestAttempt" RENAME CONSTRAINT "mockTestAttempt_setNo_check" TO "gsMockTestAttempt_setNo_check";
ALTER TABLE public."mockTestAttempt" RENAME CONSTRAINT "mockTestAttempt_setNo_not_null" TO "gsMockTestAttempt_setNo_not_null";
ALTER TABLE public."mockTestAttempt" RENAME CONSTRAINT "mockTestAttempt_startedAt_not_null" TO "gsMockTestAttempt_startedAt_not_null";
ALTER TABLE public."mockTestAttempt" RENAME CONSTRAINT "mockTestAttempt_studentId_fkey" TO "gsMockTestAttempt_studentId_fkey";
ALTER TABLE public."mockTestAttempt" RENAME CONSTRAINT "mockTestAttempt_studentId_not_null" TO "gsMockTestAttempt_studentId_not_null";
ALTER TABLE public."mockTestAttempt" RENAME CONSTRAINT "mockTestAttempt_testId_fkey" TO "gsMockTestAttempt_testId_fkey";
ALTER TABLE public."mockTestAttempt" RENAME CONSTRAINT "mockTestAttempt_testId_not_null" TO "gsMockTestAttempt_testId_not_null";
ALTER TABLE public."mockTestFinalResult" RENAME CONSTRAINT "mockTestFinalResult_completedAt_not_null" TO "gsMockTestFinalResult_completedAt_not_null";
ALTER TABLE public."mockTestFinalResult" RENAME CONSTRAINT "mockTestFinalResult_id_not_null" TO "gsMockTestFinalResult_id_not_null";
ALTER TABLE public."mockTestFinalResult" RENAME CONSTRAINT "mockTestFinalResult_marksObtained_not_null" TO "gsMockTestFinalResult_marksObtained_not_null";
ALTER TABLE public."mockTestFinalResult" RENAME CONSTRAINT "mockTestFinalResult_marks_check" TO "gsMockTestFinalResult_marks_check";
ALTER TABLE public."mockTestFinalResult" RENAME CONSTRAINT "mockTestFinalResult_studentId_fkey" TO "gsMockTestFinalResult_studentId_fkey";
ALTER TABLE public."mockTestFinalResult" RENAME CONSTRAINT "mockTestFinalResult_studentId_not_null" TO "gsMockTestFinalResult_studentId_not_null";
ALTER TABLE public."mockTestFinalResult" RENAME CONSTRAINT "mockTestFinalResult_testId_fkey" TO "gsMockTestFinalResult_testId_fkey";
ALTER TABLE public."mockTestFinalResult" RENAME CONSTRAINT "mockTestFinalResult_testId_not_null" TO "gsMockTestFinalResult_testId_not_null";
ALTER TABLE public."mockTestFinalResult" RENAME CONSTRAINT "mockTestFinalResult_totalMarks_not_null" TO "gsMockTestFinalResult_totalMarks_not_null";
ALTER TABLE public."mockTestGs" RENAME CONSTRAINT "mockTestGs_approvedByAdmin_not_null" TO "gsMockTest_approvedByAdmin_not_null";
ALTER TABLE public."mockTestGs" RENAME CONSTRAINT "mockTestGs_availableDays_check" TO "gsMockTest_availableDays_check";
ALTER TABLE public."mockTestGs" RENAME CONSTRAINT "mockTestGs_availableDays_not_null" TO "gsMockTest_availableDays_not_null";
ALTER TABLE public."mockTestGs" RENAME CONSTRAINT "mockTestGs_breakMinutes_check" TO "gsMockTest_breakMinutes_check";
ALTER TABLE public."mockTestGs" RENAME CONSTRAINT "mockTestGs_breakMinutes_not_null" TO "gsMockTest_breakMinutes_not_null";
ALTER TABLE public."mockTestGs" RENAME CONSTRAINT "mockTestGs_createdDate_not_null" TO "gsMockTest_createdDate_not_null";
ALTER TABLE public."mockTestGs" RENAME CONSTRAINT "mockTestGs_id_not_null" TO "gsMockTest_id_not_null";
ALTER TABLE public."mockTestGs" RENAME CONSTRAINT "mockTestGs_name_not_null" TO "gsMockTest_name_not_null";
ALTER TABLE public."mockTestGs" RENAME CONSTRAINT "mockTestGs_programmeCode_fkey" TO "gsMockTest_programmeCode_fkey";
ALTER TABLE public."mockTestGs" RENAME CONSTRAINT "mockTestGs_programmeCode_not_null" TO "gsMockTest_programmeCode_not_null";
ALTER TABLE public."mockTestGs" RENAME CONSTRAINT "mockTestGs_testDate_not_null" TO "gsMockTest_testDate_not_null";
ALTER TABLE public."mockTestGsComp" RENAME CONSTRAINT "mockTestGsComp_compStory_not_null" TO "gsMockTestComp_compStory_not_null";
ALTER TABLE public."mockTestGsComp" RENAME CONSTRAINT "mockTestGsComp_id_not_null" TO "gsMockTestComp_id_not_null";
ALTER TABLE public."mockTestGsComp" RENAME CONSTRAINT "mockTestGsComp_setNo_check" TO "gsMockTestComp_setNo_check";
ALTER TABLE public."mockTestGsComp" RENAME CONSTRAINT "mockTestGsComp_setNo_not_null" TO "gsMockTestComp_setNo_not_null";
ALTER TABLE public."mockTestGsComp" RENAME CONSTRAINT "mockTestGsComp_testId_fkey" TO "gsMockTestComp_testId_fkey";
ALTER TABLE public."mockTestGsComp" RENAME CONSTRAINT "mockTestGsComp_testId_not_null" TO "gsMockTestComp_testId_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_answer_check" TO "gsMockTestQuestion_answer_check";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_comp_check" TO "gsMockTestQuestion_comp_check";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_comp_fkey" TO "gsMockTestQuestion_comp_fkey";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_correctAnswer_not_null" TO "gsMockTestQuestion_correctAnswer_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_createdDate_not_null" TO "gsMockTestQuestion_createdDate_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_id_not_null" TO "gsMockTestQuestion_id_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_no_markup" TO "gsMockTestQuestion_no_markup";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_optionA_not_null" TO "gsMockTestQuestion_optionA_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_optionB_not_null" TO "gsMockTestQuestion_optionB_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_optionC_not_null" TO "gsMockTestQuestion_optionC_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_optionD_not_null" TO "gsMockTestQuestion_optionD_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_optionFormat_check" TO "gsMockTestQuestion_optionFormat_check";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_optionFormat_not_null" TO "gsMockTestQuestion_optionFormat_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_part_check" TO "gsMockTestQuestion_part_check";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_part_not_null" TO "gsMockTestQuestion_part_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_quest_not_null" TO "gsMockTestQuestion_quest_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_questionOrder_not_null" TO "gsMockTestQuestion_questionOrder_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_section_fkey" TO "gsMockTestQuestion_section_fkey";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_setNo_not_null" TO "gsMockTestQuestion_setNo_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_stemFormat_check" TO "gsMockTestQuestion_stemFormat_check";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_stemFormat_not_null" TO "gsMockTestQuestion_stemFormat_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_subject_not_null" TO "gsMockTestQuestion_subject_not_null";
ALTER TABLE public."mockTestGsQuestion" RENAME CONSTRAINT "mockTestGsQuestion_testId_not_null" TO "gsMockTestQuestion_testId_not_null";
ALTER TABLE public."mockTestGsSection" RENAME CONSTRAINT "mockTestGsSection_durationMinutes_not_null" TO "gsMockTestSection_durationMinutes_not_null";
ALTER TABLE public."mockTestGsSection" RENAME CONSTRAINT "mockTestGsSection_duration_check" TO "gsMockTestSection_duration_check";
ALTER TABLE public."mockTestGsSection" RENAME CONSTRAINT "mockTestGsSection_id_not_null" TO "gsMockTestSection_id_not_null";
ALTER TABLE public."mockTestGsSection" RENAME CONSTRAINT "mockTestGsSection_part_check" TO "gsMockTestSection_part_check";
ALTER TABLE public."mockTestGsSection" RENAME CONSTRAINT "mockTestGsSection_part_not_null" TO "gsMockTestSection_part_not_null";
ALTER TABLE public."mockTestGsSection" RENAME CONSTRAINT "mockTestGsSection_sectionOrder_not_null" TO "gsMockTestSection_sectionOrder_not_null";
ALTER TABLE public."mockTestGsSection" RENAME CONSTRAINT "mockTestGsSection_setNo_check" TO "gsMockTestSection_setNo_check";
ALTER TABLE public."mockTestGsSection" RENAME CONSTRAINT "mockTestGsSection_setNo_not_null" TO "gsMockTestSection_setNo_not_null";
ALTER TABLE public."mockTestGsSection" RENAME CONSTRAINT "mockTestGsSection_subject_check" TO "gsMockTestSection_subject_check";
ALTER TABLE public."mockTestGsSection" RENAME CONSTRAINT "mockTestGsSection_subject_not_null" TO "gsMockTestSection_subject_not_null";
ALTER TABLE public."mockTestGsSection" RENAME CONSTRAINT "mockTestGsSection_testId_fkey" TO "gsMockTestSection_testId_fkey";
ALTER TABLE public."mockTestGsSection" RENAME CONSTRAINT "mockTestGsSection_testId_not_null" TO "gsMockTestSection_testId_not_null";
ALTER TABLE public."mockTestResults" RENAME CONSTRAINT "mockTestResults_answeredAt_not_null" TO "gsMockTestResults_answeredAt_not_null";
ALTER TABLE public."mockTestResults" RENAME CONSTRAINT "mockTestResults_chosen_check" TO "gsMockTestResults_chosen_check";
ALTER TABLE public."mockTestResults" RENAME CONSTRAINT "mockTestResults_correctOption_not_null" TO "gsMockTestResults_correctOption_not_null";
ALTER TABLE public."mockTestResults" RENAME CONSTRAINT "mockTestResults_flaggedUnclear_not_null" TO "gsMockTestResults_flaggedUnclear_not_null";
ALTER TABLE public."mockTestResults" RENAME CONSTRAINT "mockTestResults_id_not_null" TO "gsMockTestResults_id_not_null";
ALTER TABLE public."mockTestResults" RENAME CONSTRAINT "mockTestResults_isCorrect_not_null" TO "gsMockTestResults_isCorrect_not_null";
ALTER TABLE public."mockTestResults" RENAME CONSTRAINT "mockTestResults_isSkipped_not_null" TO "gsMockTestResults_isSkipped_not_null";
ALTER TABLE public."mockTestResults" RENAME CONSTRAINT "mockTestResults_questionId_fkey" TO "gsMockTestResults_questionId_fkey";
ALTER TABLE public."mockTestResults" RENAME CONSTRAINT "mockTestResults_questionId_not_null" TO "gsMockTestResults_questionId_not_null";
ALTER TABLE public."mockTestResults" RENAME CONSTRAINT "mockTestResults_sectionAttemptId_fkey" TO "gsMockTestResults_sectionAttemptId_fkey";
ALTER TABLE public."mockTestResults" RENAME CONSTRAINT "mockTestResults_sectionAttemptId_not_null" TO "gsMockTestResults_sectionAttemptId_not_null";
ALTER TABLE public."mockTestResults" RENAME CONSTRAINT "mockTestResults_studentId_fkey" TO "gsMockTestResults_studentId_fkey";
ALTER TABLE public."mockTestResults" RENAME CONSTRAINT "mockTestResults_studentId_not_null" TO "gsMockTestResults_studentId_not_null";
ALTER TABLE public."mockTestSectionAttempt" RENAME CONSTRAINT "mockTestSectionAttempt_attemptId_fkey" TO "gsMockTestSectionAttempt_attemptId_fkey";
ALTER TABLE public."mockTestSectionAttempt" RENAME CONSTRAINT "mockTestSectionAttempt_attemptId_not_null" TO "gsMockTestSectionAttempt_attemptId_not_null";
ALTER TABLE public."mockTestSectionAttempt" RENAME CONSTRAINT "mockTestSectionAttempt_endsAt_not_null" TO "gsMockTestSectionAttempt_endsAt_not_null";
ALTER TABLE public."mockTestSectionAttempt" RENAME CONSTRAINT "mockTestSectionAttempt_ends_check" TO "gsMockTestSectionAttempt_ends_check";
ALTER TABLE public."mockTestSectionAttempt" RENAME CONSTRAINT "mockTestSectionAttempt_id_not_null" TO "gsMockTestSectionAttempt_id_not_null";
ALTER TABLE public."mockTestSectionAttempt" RENAME CONSTRAINT "mockTestSectionAttempt_reason_check" TO "gsMockTestSectionAttempt_reason_check";
ALTER TABLE public."mockTestSectionAttempt" RENAME CONSTRAINT "mockTestSectionAttempt_sectionId_fkey" TO "gsMockTestSectionAttempt_sectionId_fkey";
ALTER TABLE public."mockTestSectionAttempt" RENAME CONSTRAINT "mockTestSectionAttempt_sectionId_not_null" TO "gsMockTestSectionAttempt_sectionId_not_null";
ALTER TABLE public."mockTestSectionAttempt" RENAME CONSTRAINT "mockTestSectionAttempt_startedAt_not_null" TO "gsMockTestSectionAttempt_startedAt_not_null";
ALTER TABLE public."studentFocus" RENAME CONSTRAINT "studentFocus_createdAt_not_null" TO "gsStudentFocus_createdAt_not_null";
ALTER TABLE public."studentFocus" RENAME CONSTRAINT "studentFocus_id_not_null" TO "gsStudentFocus_id_not_null";
ALTER TABLE public."studentFocus" RENAME CONSTRAINT "studentFocus_label_not_null" TO "gsStudentFocus_label_not_null";
ALTER TABLE public."studentFocus" RENAME CONSTRAINT "studentFocus_setById_fkey" TO "gsStudentFocus_setById_fkey";
ALTER TABLE public."studentFocus" RENAME CONSTRAINT "studentFocus_studentId_fkey" TO "gsStudentFocus_studentId_fkey";
ALTER TABLE public."studentFocus" RENAME CONSTRAINT "studentFocus_studentId_not_null" TO "gsStudentFocus_studentId_not_null";
ALTER TABLE public."studentFocus" RENAME CONSTRAINT "studentFocus_subject_not_null" TO "gsStudentFocus_subject_not_null";
ALTER TABLE public."testTrackerEnglish" RENAME CONSTRAINT "testTrackerEnglish_id_not_null" TO "gsTestTrackerEnglish_id_not_null";
ALTER TABLE public."testTrackerEnglish" RENAME CONSTRAINT "testTrackerEnglish_isAnsRight_not_null" TO "gsTestTrackerEnglish_isAnsRight_not_null";
ALTER TABLE public."testTrackerEnglish" RENAME CONSTRAINT "testTrackerEnglish_isSkipped_not_null" TO "gsTestTrackerEnglish_isSkipped_not_null";
ALTER TABLE public."testTrackerEnglish" RENAME CONSTRAINT "testTrackerEnglish_questionId_fkey" TO "gsTestTrackerEnglish_questionId_fkey";
ALTER TABLE public."testTrackerEnglish" RENAME CONSTRAINT "testTrackerEnglish_questionId_not_null" TO "gsTestTrackerEnglish_questionId_not_null";
ALTER TABLE public."testTrackerEnglish" RENAME CONSTRAINT "testTrackerEnglish_studentId_fkey" TO "gsTestTrackerEnglish_studentId_fkey";
ALTER TABLE public."testTrackerEnglish" RENAME CONSTRAINT "testTrackerEnglish_studentId_not_null" TO "gsTestTrackerEnglish_studentId_not_null";
ALTER TABLE public."testTrackerEnglish" RENAME CONSTRAINT "testTrackerEnglish_testId_fkey" TO "gsTestTrackerEnglish_testId_fkey";
ALTER TABLE public."testTrackerEnglish" RENAME CONSTRAINT "testTrackerEnglish_testId_not_null" TO "gsTestTrackerEnglish_testId_not_null";
ALTER TABLE public."testTrackerEnglishMain" RENAME CONSTRAINT "testTrackerEnglishMain_gsEngCompId_fkey" TO "gsTestTrackerEnglishMain_gsEngCompId_fkey";
ALTER TABLE public."testTrackerEnglishMain" RENAME CONSTRAINT "testTrackerEnglishMain_gsEngCompId_not_null" TO "gsTestTrackerEnglishMain_gsEngCompId_not_null";
ALTER TABLE public."testTrackerEnglishMain" RENAME CONSTRAINT "testTrackerEnglishMain_id_not_null" TO "gsTestTrackerEnglishMain_id_not_null";
ALTER TABLE public."testTrackerEnglishMain" RENAME CONSTRAINT "testTrackerEnglishMain_studentId_fkey" TO "gsTestTrackerEnglishMain_studentId_fkey";
ALTER TABLE public."testTrackerEnglishMain" RENAME CONSTRAINT "testTrackerEnglishMain_studentId_not_null" TO "gsTestTrackerEnglishMain_studentId_not_null";
ALTER TABLE public."testTrackerEnglishMain" RENAME CONSTRAINT "testTrackerEnglishMain_testStartTime_not_null" TO "gsTestTrackerEnglishMain_testStartTime_not_null";
ALTER TABLE public."testTrackerMath" RENAME CONSTRAINT "testTrackerMath_flaggedUnclear_not_null" TO "gsTestTrackerMath_flaggedUnclear_not_null";
ALTER TABLE public."testTrackerMath" RENAME CONSTRAINT "testTrackerMath_id_not_null" TO "gsTestTrackerMath_id_not_null";
ALTER TABLE public."testTrackerMath" RENAME CONSTRAINT "testTrackerMath_isAnsRight_not_null" TO "gsTestTrackerMath_isAnsRight_not_null";
ALTER TABLE public."testTrackerMath" RENAME CONSTRAINT "testTrackerMath_isSkipped_not_null" TO "gsTestTrackerMath_isSkipped_not_null";
ALTER TABLE public."testTrackerMath" RENAME CONSTRAINT "testTrackerMath_questionId_fkey" TO "gsTestTrackerMath_questionId_fkey";
ALTER TABLE public."testTrackerMath" RENAME CONSTRAINT "testTrackerMath_questionId_not_null" TO "gsTestTrackerMath_questionId_not_null";
ALTER TABLE public."testTrackerMath" RENAME CONSTRAINT "testTrackerMath_studentId_fkey" TO "gsTestTrackerMath_studentId_fkey";
ALTER TABLE public."testTrackerMath" RENAME CONSTRAINT "testTrackerMath_studentId_not_null" TO "gsTestTrackerMath_studentId_not_null";
ALTER TABLE public."testTrackerMath" RENAME CONSTRAINT "testTrackerMath_testId_fkey" TO "gsTestTrackerMath_testId_fkey";
ALTER TABLE public."testTrackerMath" RENAME CONSTRAINT "testTrackerMath_testId_not_null" TO "gsTestTrackerMath_testId_not_null";
ALTER TABLE public."testTrackerMathMain" RENAME CONSTRAINT "testTrackerMathMain_id_not_null" TO "gsTestTrackerMathMain_id_not_null";
ALTER TABLE public."testTrackerMathMain" RENAME CONSTRAINT "testTrackerMathMain_studentId_fkey" TO "gsTestTrackerMathMain_studentId_fkey";
ALTER TABLE public."testTrackerMathMain" RENAME CONSTRAINT "testTrackerMathMain_studentId_not_null" TO "gsTestTrackerMathMain_studentId_not_null";
ALTER TABLE public."testTrackerMathMain" RENAME CONSTRAINT "testTrackerMathMain_testStartTime_not_null" TO "gsTestTrackerMathMain_testStartTime_not_null";
ALTER TABLE public."testTrackerNvr" RENAME CONSTRAINT "testTrackerNvr_flaggedUnclear_not_null" TO "gsTestTrackerNvr_flaggedUnclear_not_null";
ALTER TABLE public."testTrackerNvr" RENAME CONSTRAINT "testTrackerNvr_id_not_null" TO "gsTestTrackerNvr_id_not_null";
ALTER TABLE public."testTrackerNvr" RENAME CONSTRAINT "testTrackerNvr_isAnsRight_not_null" TO "gsTestTrackerNvr_isAnsRight_not_null";
ALTER TABLE public."testTrackerNvr" RENAME CONSTRAINT "testTrackerNvr_isSkipped_not_null" TO "gsTestTrackerNvr_isSkipped_not_null";
ALTER TABLE public."testTrackerNvr" RENAME CONSTRAINT "testTrackerNvr_questionId_fkey" TO "gsTestTrackerNvr_questionId_fkey";
ALTER TABLE public."testTrackerNvr" RENAME CONSTRAINT "testTrackerNvr_questionId_not_null" TO "gsTestTrackerNvr_questionId_not_null";
ALTER TABLE public."testTrackerNvr" RENAME CONSTRAINT "testTrackerNvr_studentId_fkey" TO "gsTestTrackerNvr_studentId_fkey";
ALTER TABLE public."testTrackerNvr" RENAME CONSTRAINT "testTrackerNvr_studentId_not_null" TO "gsTestTrackerNvr_studentId_not_null";
ALTER TABLE public."testTrackerNvr" RENAME CONSTRAINT "testTrackerNvr_testId_fkey" TO "gsTestTrackerNvr_testId_fkey";
ALTER TABLE public."testTrackerNvr" RENAME CONSTRAINT "testTrackerNvr_testId_not_null" TO "gsTestTrackerNvr_testId_not_null";
ALTER TABLE public."testTrackerNvrMain" RENAME CONSTRAINT "testTrackerNvrMain_id_not_null" TO "gsTestTrackerNvrMain_id_not_null";
ALTER TABLE public."testTrackerNvrMain" RENAME CONSTRAINT "testTrackerNvrMain_studentId_fkey" TO "gsTestTrackerNvrMain_studentId_fkey";
ALTER TABLE public."testTrackerNvrMain" RENAME CONSTRAINT "testTrackerNvrMain_studentId_not_null" TO "gsTestTrackerNvrMain_studentId_not_null";
ALTER TABLE public."testTrackerNvrMain" RENAME CONSTRAINT "testTrackerNvrMain_testStartTime_not_null" TO "gsTestTrackerNvrMain_testStartTime_not_null";
ALTER TABLE public."testTrackerVR" RENAME CONSTRAINT "fk_testTrackerVR_question" TO "fk_gsTestTrackerVR_question";
ALTER TABLE public."testTrackerVR" RENAME CONSTRAINT "fk_testTrackerVR_test" TO "fk_gsTestTrackerVR_test";
ALTER TABLE public."testTrackerVR" RENAME CONSTRAINT "testTrackerVR_flaggedUnclear_not_null" TO "gsTestTrackerVR_flaggedUnclear_not_null";
ALTER TABLE public."testTrackerVR" RENAME CONSTRAINT "testTrackerVR_id_not_null" TO "gsTestTrackerVR_id_not_null";
ALTER TABLE public."testTrackerVRMain" RENAME CONSTRAINT "testTrackerVRMain_id_not_null" TO "gsTestTrackerVRMain_id_not_null";

-- 3. Id sequences.
ALTER SEQUENCE public."mockTestAccess_id_seq" RENAME TO "gsMockTestAccess_id_seq";
ALTER SEQUENCE public."mockTestAttempt_id_seq" RENAME TO "gsMockTestAttempt_id_seq";
ALTER SEQUENCE public."mockTestFinalResult_id_seq" RENAME TO "gsMockTestFinalResult_id_seq";
ALTER SEQUENCE public."mockTestGsComp_id_seq" RENAME TO "gsMockTestComp_id_seq";
ALTER SEQUENCE public."mockTestGsQuestion_id_seq" RENAME TO "gsMockTestQuestion_id_seq";
ALTER SEQUENCE public."mockTestGsSection_id_seq" RENAME TO "gsMockTestSection_id_seq";
ALTER SEQUENCE public."mockTestGs_id_seq" RENAME TO "gsMockTest_id_seq";
ALTER SEQUENCE public."mockTestResults_id_seq" RENAME TO "gsMockTestResults_id_seq";
ALTER SEQUENCE public."mockTestSectionAttempt_id_seq" RENAME TO "gsMockTestSectionAttempt_id_seq";
ALTER SEQUENCE public."studentFocus_id_seq" RENAME TO "gsStudentFocus_id_seq";
ALTER SEQUENCE public."testTrackerEnglishMain_id_seq" RENAME TO "gsTestTrackerEnglishMain_id_seq";
ALTER SEQUENCE public."testTrackerEnglish_id_seq" RENAME TO "gsTestTrackerEnglish_id_seq";
ALTER SEQUENCE public."testTrackerMathMain_id_seq" RENAME TO "gsTestTrackerMathMain_id_seq";
ALTER SEQUENCE public."testTrackerMath_id_seq" RENAME TO "gsTestTrackerMath_id_seq";
ALTER SEQUENCE public."testTrackerNvrMain_id_seq" RENAME TO "gsTestTrackerNvrMain_id_seq";
ALTER SEQUENCE public."testTrackerNvr_id_seq" RENAME TO "gsTestTrackerNvr_id_seq";
ALTER SEQUENCE public."testTrackerVRMain_id_seq" RENAME TO "gsTestTrackerVRMain_id_seq";
ALTER SEQUENCE public."testTrackerVR_id_seq" RENAME TO "gsTestTrackerVR_id_seq";

-- 4. The tables.
ALTER TABLE public."testTrackerMathMain" RENAME TO "gsTestTrackerMathMain";
ALTER TABLE public."testTrackerMath" RENAME TO "gsTestTrackerMath";
ALTER TABLE public."testTrackerVRMain" RENAME TO "gsTestTrackerVRMain";
ALTER TABLE public."testTrackerVR" RENAME TO "gsTestTrackerVR";
ALTER TABLE public."testTrackerNvrMain" RENAME TO "gsTestTrackerNvrMain";
ALTER TABLE public."testTrackerNvr" RENAME TO "gsTestTrackerNvr";
ALTER TABLE public."testTrackerEnglishMain" RENAME TO "gsTestTrackerEnglishMain";
ALTER TABLE public."testTrackerEnglish" RENAME TO "gsTestTrackerEnglish";
ALTER TABLE public."studentFocus" RENAME TO "gsStudentFocus";
ALTER TABLE public."mockTestAttempt" RENAME TO "gsMockTestAttempt";
ALTER TABLE public."mockTestSectionAttempt" RENAME TO "gsMockTestSectionAttempt";
ALTER TABLE public."mockTestResults" RENAME TO "gsMockTestResults";
ALTER TABLE public."mockTestFinalResult" RENAME TO "gsMockTestFinalResult";
ALTER TABLE public."mockTestAccess" RENAME TO "gsMockTestAccess";
ALTER TABLE public."mockTestGs" RENAME TO "gsMockTest";
ALTER TABLE public."mockTestGsSection" RENAME TO "gsMockTestSection";
ALTER TABLE public."mockTestGsComp" RENAME TO "gsMockTestComp";
ALTER TABLE public."mockTestGsQuestion" RENAME TO "gsMockTestQuestion";

COMMIT;

-- ---------------------------------------------------------------------------
-- Check afterwards (should list 18 tables):
--   SELECT tablename FROM pg_tables
--    WHERE schemaname = 'public' AND tablename ~ '^gs(TestTracker|StudentFocus|MockTest)'
--    ORDER BY 1;
-- ---------------------------------------------------------------------------
