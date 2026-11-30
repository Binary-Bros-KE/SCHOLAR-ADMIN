export type Choice = {
  schoolId: string;
  institution: string;
  workspace: "admin" | "tutor" | "student";
  role: string;
  legacy: boolean;
};
export type Session = {
  mfaRequired?: boolean;
  mfaEnrolled?: boolean;
  platformOperator?: boolean;
  authenticated: boolean;
  user?: { id: string; name: string; email: string };
  csrfToken?: string;
  choices?: Choice[];
};
export type Workspace = {
  context: Choice & { actions: string[] };
  summary: {
    students: number;
    activeStudents: number;
    classes: number;
    attendanceToday: number;
  };
  students: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
    active: boolean;
    birthDate?: string | null;
  }[];
  studentsTruncated: boolean;
  classes: {
    id: string;
    name: string;
    capacity: number | null;
    active: boolean;
  }[];
  asOf: string;
  schoolDay: string;
};
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}
export async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    csrf?: string;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const response = await fetch(path, {
    method: options.method ?? "GET",
    credentials: "same-origin",
    cache: "no-store",
    signal: options.signal ?? AbortSignal.timeout(15000),
    headers: {
      Accept: "application/json",
      ...(options.body !== undefined
        ? { "Content-Type": "application/json" }
        : {}),
      ...(options.csrf ? { "X-Scholar-CSRF": options.csrf } : {}),
    },
    ...(options.body !== undefined
      ? { body: JSON.stringify(options.body) }
      : {}),
  });
  if (response.status === 204) return undefined as T;
  const result = await response.json();
  if (!response.ok)
    throw new ApiError(response.status, result.error ?? "REQUEST_FAILED");
  return result;
}
export const errorMessage = (error: unknown) =>
  error instanceof ApiError
    ? ({
        INVALID_CREDENTIALS: "The email or password is incorrect.",
        INVITATION_UNAVAILABLE:
          "This invitation expired, was revoked or has already been accepted. Ask your administrator to reissue it.",
        RECOVERY_UNAVAILABLE:
          "This recovery token expired or was already used. Request a new token.",
        SHARED_IDENTITY_RECOVERY_REQUIRES_OPERATOR:
          "This identity belongs to more than one institution. Password recovery requires the account owner or platform operator; this institution cannot reset it.",
        STALE_EMPLOYEE:
          "This employee changed while the form was open. Close the form, refresh the employee and review the latest version.",
        CONFLICT:
          "A record with these details already exists. Refresh and check the employee number or department name.",
        INVALID_DEPARTMENT: "Select an active department in this institution.",
        EMPLOYEE_ACTIVATION_FIELDS_REQUIRED:
          "Set the department, job title and employment start date before activation.",
        CANNOT_CHANGE_SELF:
          "You cannot change your own access through employee administration.",
        OWNER_PROTECTED:
          "The institution owner is protected from these employee access changes.",
        LAST_SUPER_ADMIN: "The last Super Admin cannot be removed.",
        INVALID_SCOPE:
          "Choose records belonging to this institution and the selected role.",
        MEMBERSHIP_EXISTS:
          "This identity is already a member. Link its existing institution account instead of accepting another invitation.",
        PASSWORD_REQUIRES_12_CHARACTERS:
          "Enter your account password (at least 12 characters).",
        RATE_LIMITED: "Too many sign-in attempts. Please wait a minute.",
        PLATFORM_FORBIDDEN: "Platform access is unavailable for this account.",
        MFA_REQUIRED: "Verify your authenticator before continuing.",
        MFA_INVALID:
          "That code is invalid or has already been used. Use a fresh code.",
        MFA_LOCKED:
          "Too many incorrect codes. Wait 15 minutes before trying again.",
        MFA_SETUP_EXPIRED: "Authenticator setup expired. Start setup again.",
        MFA_CHALLENGE_EXPIRED: "Your sign-in challenge expired. Sign in again.",
        STALE_VERSION:
          "This record changed. Cancel, refresh and reopen it before saving.",
        PLAN_UNAVAILABLE:
          "Choose an available plan. Refresh Plans to check its status.",
        INVOICE_VOIDED:
          "This invoice was voided. Issue a replacement invoice if needed.",
        INVOICE_UNPAID: "Settle the invoice before issuing a licence key.",
        INVOICE_IN_USE:
          "Reverse recorded payments first. An invoice with redeemed coverage cannot be voided.",
        PAYMENT_EXCEEDS_BALANCE:
          "The payment exceeds this invoice's outstanding balance.",
        PAYMENT_REFERENCE_EXISTS:
          "This payment method and reference are already recorded. Check Payments before retrying.",
        PAYMENT_ALREADY_REVERSED: "This payment has already been reversed.",
        LICENCE_UNAVAILABLE:
          "This licence is expired, revoked or already redeemed. Check Licences and the coverage end date.",
        LICENCE_STALE_COVERAGE:
          "The subscription changed after this invoice was issued. Issue a new invoice for the current subscription version.",
        INVALID_INPUT:
          "Review the form values, including the coverage dates and price.",
        TENANT_SUSPENDED:
          "This institution is suspended. Contact the platform operator.",
        OWNER_VERIFICATION_REQUIRED:
          "Verify the owner and institution before issuing activation.",
        ONBOARDING_EXISTS:
          "A pending owner activation already exists for this institution and email. Reissue or revoke it first.",
        DATABASE_NOT_CONFIGURED:
          "The school server is not connected to its database. Ask your administrator to finish setup.",
        UNAUTHORIZED: "Your session has ended. Please sign in again.",
        WORKSPACE_FORBIDDEN: "You no longer have access to this workspace.",
        SCHOOL_SESSION_REVOKED: "Your access to this institution was revoked.",
        FORBIDDEN: "You do not have permission to view this workspace.",
        ORIGIN_FORBIDDEN:
          "The website address does not match the server configuration.",
        CSRF_REQUIRED: "Your session needs refreshing. Reload and try again.",
      }[error.code] ??
      (
        {
          STALE_ACADEMIC_RECORD:
            "Someone changed this academic record. Close the editor and reopen the current record before saving changes.",
          STALE_TEACHING_RECORD:
            "Teaching, registration or assessment data changed. Cancel the form, refresh learning and review the latest records.",
          TEACHING_ADMIN_REQUIRED:
            "An Academic Administrator or Super Admin must make this decision.",
          TEACHING_TUTOR_UNAVAILABLE:
            "Choose an active institution account with a Tutor assignment.",
          TEACHING_OFFERING_CLOSED:
            "This action requires an open offering and academic period.",
          TEACHING_INVALID_PLAN:
            "Review assessment names, dates, maximum points and unique identifiers.",
          TEACHING_INVALID_WEIGHTS: "Assessment weights cannot exceed 100%.",
          TEACHING_WEIGHTS_INCOMPLETE:
            "Assessment weights must total exactly 100% before publication.",
          TEACHING_MARKS_INCOMPLETE:
            "Every assessment needs a valid score or an explicit absence for every current student.",
          TEACHING_PLAN_LOCKED:
            "Assessment definitions are protected after marking begins. Review the existing plan.",
          TEACHING_PLAN_REQUIRED:
            "Configure the assessment plan before publishing results.",
          TEACHING_RESULTS_PUBLISHED:
            "Results are already published. An administrator must withdraw the publication before corrections or new enrollment.",
          TEACHING_PUBLICATION_WITHDRAWN:
            "This publication has already been withdrawn.",
          TEACHING_ASSESSMENT_UNAVAILABLE:
            "Choose an existing assessment whose date has arrived.",
          TEACHING_INVALID_SCORE:
            "Enter a score within the assessment maximum, or record an explicit absence.",
          TEACHING_INVALID_ATTENDANCE_DATE:
            "Choose a teaching date when the student was enrolled, today or earlier.",
          TEACHING_INVALID_DATE:
            "Assessment dates must fall within the academic period.",
          TEACHING_STUDENT_INACTIVE:
            "Draft marking requires an active student, program and course registration.",
          TEACHING_ROSTER_EMPTY:
            "There are no current active students to publish results for.",
          TEACHING_USE_EXISTING_MARK:
            "This record already exists. Refresh before correcting it.",
          TEACHING_INVALID_MEETING:
            "Choose a weekday and a valid start and end time on the same day.",
          TEACHING_TIMETABLE_CONFLICT:
            "This offering already has an overlapping meeting.",
          TEACHING_ROOM_CONFLICT:
            "This room is already scheduled at that time.",
          TEACHING_TUTOR_CONFLICT:
            "An assigned tutor already teaches at that time.",
          TEACHING_STUDENT_CONFLICT:
            "A registered student has another class at that time.",
          TEACHING_HISTORY_PROTECTED:
            "This offering has teaching history. Its academic references are protected.",
          TEACHING_CATALOG_CHANGED:
            "Teaching data changed while loading. Refresh for a consistent view.",
          TEACHING_CONTEXT_LIMIT:
            "This view exceeds the current teaching detail limit. Ask an administrator to review it.",
          TEACHING_HISTORY_LIMIT:
            "This record reached its correction-history limit.",
          STUDENT_ACCOUNT_EXISTS:
            "This student or account already has a student link. Review the current access before replacing it.",
          STALE_FINANCE_RECORD:
            "A financial record changed. Cancel the form, refresh finance and review current amounts before trying again.",
          FINANCE_CATALOG_CHANGED:
            "Finance changed while loading. Refresh to load a consistent view.",
          FINANCE_APPROVAL_REQUIRED:
            "A Super Admin must approve this fee structure change or reversal.",
          FINANCE_INVALID_AMOUNT:
            "Enter a positive KES amount with at most two decimal places, within the supported transaction limit.",
          FINANCE_INVALID_ITEMS:
            "Use one to thirty charges, with unique codes, descriptions and positive exact amounts.",
          FINANCE_INVALID_DATE:
            "Enter a valid date. Payment dates cannot be in the future and new invoice due dates cannot be in the past.",
          FINANCE_INVALID_METHOD: "Choose cash, bank or mobile money.",
          FINANCE_INVALID_REFERENCE:
            "Use letters, numbers, dots, hyphens, slashes or underscores for the payment reference.",
          FINANCE_REFERENCE_UNAVAILABLE:
            "Choose academic records belonging to this institution.",
          FINANCE_FEE_LOCKED:
            "Activated fee structures are protected. Archive this structure without changing its charges, or create a new structure.",
          FINANCE_REGISTRATION_UNAVAILABLE:
            "Billing requires an active student identity and a pending or active program registration.",
          FINANCE_FEE_UNAVAILABLE:
            "Choose an active fee structure matching the program in an available academic period.",
          FINANCE_DUPLICATE_BILL:
            "A current invoice already exists for this fee structure, registration and period.",
          FINANCE_DUPLICATE_PAYMENT:
            "This payment reference has already been recorded for this method, including reversed receipts. Review the original record.",
          FINANCE_ALLOCATION_UNAVAILABLE:
            "Allocate a posted payment to an issued invoice for the same student.",
          FINANCE_ALLOCATION_EXCEEDS_BALANCE:
            "The amount exceeds the available receipt credit or outstanding invoice balance.",
          FINANCE_ALREADY_REVERSED:
            "This record has already been reversed or voided. Refresh to review its history.",
          FINANCE_UNALLOCATE_FIRST:
            "A Super Admin must void active allocations before reversing this document.",
          FINANCE_CONTEXT_LIMIT:
            "This account exceeds the current detail limit. Ask your administrator to review its history.",
          FINANCE_JOURNAL_UNAVAILABLE:
            "The original journal is unavailable. Ask your administrator to investigate before proceeding.",
          FINANCE_RECORD_EXISTS:
            "This financial record identifier already exists. Refresh and review the record.",
          STALE_REGISTRATION_RECORD:
            "Someone changed this profile or registration. Cancel the form, refresh records and review the latest version.",
          REGISTRATION_DIRECTORY_CHANGED:
            "The student directory changed while loading. Refresh to load a consistent version.",
          REGISTRATION_INVALID_PROFILE:
            "Check the contact fields and email addresses. Up to ten contacts and ten sponsors are allowed.",
          REGISTRATION_INVALID_STATE:
            "This decision is unavailable in the current registration state. Refresh and review the record.",
          REGISTRATION_ACTIVE_PROGRAM_REQUIRED:
            "Activate the program and ensure the student identity is active before enrolling in courses.",
          REGISTRATION_STUDENT_INACTIVE:
            "This student identity is inactive. Review their status before activating registration.",
          REGISTRATION_OTHER_ACTIVE_PROGRAM:
            "Another program is pending or active. Review the student program history first.",
          REGISTRATION_REFERENCE_UNAVAILABLE:
            "A referenced program, curriculum, campus or intake is unavailable. Review academic configuration.",
          REGISTRATION_COHORT_UNAVAILABLE:
            "Choose an active cohort belonging to the selected intake.",
          REGISTRATION_COHORT_FULL: "The selected cohort is full.",
          REGISTRATION_OFFERING_UNAVAILABLE:
            "The offering must be open and match this student curriculum and campus, in an open period.",
          REGISTRATION_WINDOW_CLOSED:
            "The registration window for this period is closed.",
          REGISTRATION_PREREQUISITES_REQUIRED:
            "Verify evidence of prerequisite completion before enrolling in this unit.",
          REGISTRATION_DUPLICATE_UNIT:
            "This student is already registered for this unit in this period.",
          REGISTRATION_OFFERING_FULL:
            "The last available seat was taken. Choose another offering or review capacity.",
          REGISTRATION_USE_EXISTING_COURSE:
            "This course has registration history. Refresh and select the existing offering to enroll again.",
          REGISTRATION_CREDIT_EXISTS:
            "This unit already has valid prior-learning verification.",
          REGISTRATION_CREDIT_IN_USE:
            "Withdraw dependent course registrations before voiding this prerequisite verification.",
          REGISTRATION_UNIT_ENROLLED:
            "This unit currently has an active course registration. Review it before verifying prior learning.",
          REGISTRATION_UNIT_ALREADY_VERIFIED:
            "This unit already has verified prior completion. Repeated attempts require a separate policy.",
          REGISTRATION_UNIT_NOT_IN_CURRICULUM:
            "Choose a unit from the pinned program curriculum.",
          REGISTRATION_INVALID_DATE:
            "Enter a valid completion date that is not in the future.",
          REGISTRATION_DIFFERENT_INTAKE_REQUIRED:
            "Choose a different intake for transfer.",
          REGISTRATION_INTAKE_HISTORY_EXISTS:
            "This student already has history in the target intake. Review the existing registration.",
          REGISTRATION_HISTORY_PROTECTED:
            "This academic record has registration history. Its identity and references are protected.",
          REGISTRATION_CAPACITY_BELOW_ENROLLMENT:
            "Withdraw affected registrations before reducing capacity or cancelling an offering.",
          REGISTRATION_CONTEXT_LIMIT:
            "This record exceeds the current detail limit. Ask your administrator to review it.",
          REGISTRATION_HISTORY_LIMIT:
            "This record has reached its decision-history limit. Ask your administrator to review it.",
          REGISTRATION_RECORD_EXISTS:
            "This registration identifier is already in use. Refresh and review the record.",
          STALE_ADMISSION_RECORD:
            "Someone changed this application or checklist. Refresh and review their changes before saving.",
          ACADEMIC_CATALOG_CHANGED:
            "The academic catalog changed while loading. Refresh to load a consistent version.",
          ADMISSION_CATALOG_CHANGED:
            "Applications changed while loading. Refresh to load the current directory.",
          ACADEMIC_INVALID_FIELDS: "Complete all fields in this academic form.",
          ACADEMIC_INVALID_TEXT: "Check required names and descriptions.",
          ACADEMIC_INVALID_CODE:
            "Use letters, numbers, dots, slashes, hyphens or underscores in codes.",
          ACADEMIC_INVALID_DATE_RANGE:
            "Check that each end date follows its start date.",
          ACADEMIC_INVALID_DATE: "Enter valid calendar dates.",
          ACADEMIC_INVALID_REFERENCE:
            "Choose valid records from this institution.",
          ACADEMIC_INVALID_NUMBER: "Check the numeric values in this form.",
          ACADEMIC_INVALID_CURRICULUM:
            "Review the curriculum units, semesters and prerequisites.",
          ADMISSION_INTAKE_NOT_OPEN: "This intake is not open for admissions.",
          ADMISSION_INTAKE_UNAVAILABLE:
            "The intake program, curriculum or campus is unavailable. Review academic configuration.",
          ADMISSION_REQUIREMENTS_INCOMPLETE:
            "Verify required documents and satisfy offer conditions before confirming admission.",
          ADMISSION_DUPLICATE_REVIEW_CHANGED:
            "Potential matches changed. Close this form and reopen admission confirmation to review the latest matches.",
          ADMISSION_OFFER_NOT_SATISFIED:
            "The offer expired or its conditions remain outstanding.",
          ADMISSION_OFFER_NOT_EXPIRED:
            "This offer has not reached its expiry date.",
          ADMISSION_INVALID_EXPIRY:
            "Set a valid offer expiry date, today or later.",
          ADMISSION_INVALID_TRANSITION:
            "This decision is unavailable in the current application state.",
          ADMISSION_INVALID_DOCUMENT:
            "Choose a document from this application checklist.",
          ADMISSION_OFFER_CONDITIONS_LOCKED:
            "Offer wording is locked. Update verification without changing the conditions.",
          ADMISSION_CHECKLIST_NOT_CONFIGURED:
            "Ask a Super Admin to configure this intake document checklist before creating applications.",
          ADMISSION_NOT_EDITABLE:
            "Applicant details cannot be edited in the current state.",
          ADMISSION_USE_DEFERRAL:
            "Use deferral to move this application to a different intake.",
          ADMISSION_DIFFERENT_INTAKE_REQUIRED:
            "Choose a different intake for deferral.",
          ADMISSION_INVALID_CONDITIONS:
            "Review condition text and verification evidence.",
          ADMISSION_ALREADY_CONVERTED:
            "This application is already admitted. Refresh to see the student record.",
          ADMISSION_ALREADY_REGISTERED:
            "This student is already registered in this intake.",
          ADMISSION_EXISTING_PROGRAM_REQUIRES_REVIEW:
            "This student already has program history requiring a registration review.",
          ADMISSION_COHORT_FULL:
            "This cohort has reached its capacity. Review the cohort placement.",
          ADMISSION_STUDENT_INACTIVE:
            "The selected student is inactive. Review their status before linking an admission.",
          INVALID_TENANT_SLUG:
            "Use 3–63 lowercase letters, numbers or hyphens. Start with a letter, end with a letter or number, and avoid reserved names such as admin or dashboard.",
          TENANT_SLUG_TAKEN:
            "That tenant slug is already in use. Choose another.",
          INVALID_TIMEZONE:
            "Enter a valid timezone, for example Africa/Nairobi.",
          OWNER_PASSWORD_REQUIRED:
            "Set an initial password of at least 12 characters for this new owner account.",
          PLAN_CURRENCY_MISMATCH:
            "Choose an active plan with the same currency as the tenant.",
          STALE_VERSION:
            "This tenant changed. Refresh and reopen it before saving.",
          NOT_FOUND: "This record is unavailable in your institution.",
          OPERATION_REUSED:
            "This request identifier has already been used for a different change. Refresh before continuing.",
        } as Record<string, string>
      )[error.code] ??
      "The server could not complete the request. Please try again.")
    : "Could not reach Scholar. Check your connection and try again.";
