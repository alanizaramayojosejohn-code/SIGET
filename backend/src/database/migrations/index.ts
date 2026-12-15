import type { MigrationInterface } from 'typeorm';
import { CreateUsers1730000000000 } from './1730000000000-create-users.js';
import { UsersPreregistration1730000012000 } from './1730000012000-users-preregistration.js';
import { UserMustChangePassword1730000014000 } from './1730000014000-user-must-change-password.js';
import { CreateTheses1730000001000 } from './1730000001000-create-theses.js';
import { CreateAssignments1730000002000 } from './1730000002000-create-assignments.js';
import { CreateReviews1730000003000 } from './1730000003000-create-reviews.js';
import { CreateEvents1730000004000 } from './1730000004000-create-events.js';
import { CreateJury1730000005000 } from './1730000005000-create-jury.js';
import { CreateThesisReports1730000006000 } from './1730000006000-create-thesis-reports.js';
import { CreateEvaluations1730000007000 } from './1730000007000-create-evaluations.js';
import { CreateDefenses1730000008000 } from './1730000008000-create-defenses.js';
import { CreateDefenseRecords1730000009000 } from './1730000009000-create-defense-records.js';
import { CreateAssignmentMaterials1730000010000 } from './1730000010000-create-assignment-materials.js';
import { AddUserLastAccess1730000011000 } from './1730000011000-add-user-last-access.js';

import { CreateAuditLog1730000013000 } from './1730000013000-create-audit-log.js';
import { CreateCatalogs1730000015000 } from './1730000015000-create-catalogs.js';
import { CreateNotifications1730000016000 } from './1730000016000-create-notifications.js';
import { CreateStudentAdvisors1730000017000 } from './1730000017000-create-student-advisors.js';
import { AddDefenseScoreObservations1730000018000 } from './1730000018000-add-defense-score-observations.js';
import { AddDefenseReschedules1730000019000 } from './1730000019000-add-defense-reschedules.js';
import { CreateThesisDocuments1730000020000 } from './1730000020000-create-thesis-documents.js';
import { ProjectProcessRedesign1730000021000 } from './1730000021000-project-process-redesign.js';
import { UserExtraRoles1730000022000 } from './1730000022000-user-extra-roles.js';
import { FormalSubmissions1730000023000 } from './1730000023000-formal-submissions.js';
import { CreateCareers1730000024000 } from './1730000024000-create-careers.js';
import { AddVoteChecklist1730000025000 } from './1730000025000-add-vote-checklist.js';
import { JuryWithoutRolesAndFinalGrade1730000026000 } from './1730000026000-jury-without-roles-and-final-grade.js';

/** Migraciones en orden cronológico. Se registran aquí de forma explícita (sin globs). */
export const migrations: (new () => MigrationInterface)[] = [
  CreateUsers1730000000000,
  CreateTheses1730000001000,
  CreateAssignments1730000002000,
  CreateReviews1730000003000,
  CreateEvents1730000004000,
  CreateJury1730000005000,
  CreateThesisReports1730000006000,
  CreateEvaluations1730000007000,
  CreateDefenses1730000008000,
  CreateDefenseRecords1730000009000,
  CreateAssignmentMaterials1730000010000,
  AddUserLastAccess1730000011000,
  UsersPreregistration1730000012000,
  CreateAuditLog1730000013000,
  UserMustChangePassword1730000014000,
  CreateCatalogs1730000015000,
  CreateNotifications1730000016000,
  CreateStudentAdvisors1730000017000,
  AddDefenseScoreObservations1730000018000,
  AddDefenseReschedules1730000019000,
  CreateThesisDocuments1730000020000,
  ProjectProcessRedesign1730000021000,
  UserExtraRoles1730000022000,
  FormalSubmissions1730000023000,
  CreateCareers1730000024000,
  AddVoteChecklist1730000025000,
  JuryWithoutRolesAndFinalGrade1730000026000,
];
